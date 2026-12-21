
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const Student = require("../models/Student");
const { sendVerificationEmail } = require("../services/emailService");

const studentRegister = async (req, res) => {
    try {
        const {
            registerNumber,
            studentName,
            githubUsername,
            email,
            password
        } = req.body;

        if (
            !registerNumber?.trim() ||
            !studentName?.trim() ||
            !githubUsername?.trim() ||
            !email?.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Register number, student name, GitHub username, email and password are required"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters long"
            });
        }

        const normalizedRegisterNumber = registerNumber.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address"
            });
        }

        if (
            !process.env.BREVO_API_KEY ||
            !process.env.MAIL_FROM ||
            !process.env.CLIENT_URL
        ) {
            return res.status(500).json({
                success: false,
                message: "Brevo email service is not configured"
            });
        }

        const existingStudent = await Student.findOne({
            $or: [
                { registerNumber: normalizedRegisterNumber },
                { email: normalizedEmail }
            ]
        });

        let student;
        let isNewStudent = false;

        if (existingStudent) {
            if (existingStudent.emailVerified) {
                return res.status(409).json({
                    success: false,
                    message:
                        existingStudent.registerNumber === normalizedRegisterNumber
                            ? "This register number is already registered"
                            : "This email address is already registered"
                });
            }

            if (
                existingStudent.registerNumber === normalizedRegisterNumber &&
                existingStudent.email &&
                existingStudent.email !== normalizedEmail
            ) {
                return res.status(409).json({
                    success: false,
                    message: "This register number is associated with another email address"
                });
            }

            if (
                existingStudent.email === normalizedEmail &&
                existingStudent.registerNumber !== normalizedRegisterNumber
            ) {
                return res.status(409).json({
                    success: false,
                    message: "This email address is associated with another register number"
                });
            }

            const passwordHash = await bcrypt.hash(password, 12);
            const verificationToken = crypto.randomBytes(32).toString("hex");
            const verificationTokenHash = crypto
                .createHash("sha256")
                .update(verificationToken)
                .digest("hex");

            existingStudent.studentName = studentName.trim();
            existingStudent.githubUsername = githubUsername.trim();
            existingStudent.email = normalizedEmail;
            existingStudent.passwordHash = passwordHash;
            existingStudent.emailVerified = false;
            existingStudent.emailVerificationTokenHash = verificationTokenHash;
            existingStudent.emailVerificationExpiresAt = new Date(
                Date.now() + 24 * 60 * 60 * 1000
            );

            await existingStudent.save();
            student = existingStudent;

            try {
                await sendVerificationEmail({
                    email: student.email,
                    studentName: student.studentName,
                    token: verificationToken
                });
            } catch (emailError) {
                console.error("Verification email sending failed:", emailError.message);

                return res.status(502).json({
                    success: false,
                    message: `Unable to send verification email: ${emailError.message || "Check your email configuration and try again."}`
                });
            }
        } else {
            isNewStudent = true;
            const passwordHash = await bcrypt.hash(password, 12);
            const verificationToken = crypto.randomBytes(32).toString("hex");
            const verificationTokenHash = crypto
                .createHash("sha256")
                .update(verificationToken)
                .digest("hex");

            student = await Student.create({
                registerNumber: normalizedRegisterNumber,
                studentName: studentName.trim(),
                githubUsername: githubUsername.trim(),
                email: normalizedEmail,
                emailVerified: false,
                emailVerificationTokenHash: verificationTokenHash,
                emailVerificationExpiresAt: new Date(
                    Date.now() + 24 * 60 * 60 * 1000
                ),
                passwordHash
            });

            try {
                await sendVerificationEmail({
                    email: student.email,
                    studentName: student.studentName,
                    token: verificationToken
                });
            } catch (emailError) {
                await Student.deleteOne({ _id: student._id });
                console.error("Verification email sending failed:", emailError.message);

                return res.status(502).json({
                    success: false,
                    message: `Unable to send verification email: ${emailError.message || "Check your email configuration and try again."}`
                });
            }
        }

        return res.status(201).json({
            success: true,
            message: "Registration successful. Check your email for the verification link.",
            student: {
                id: student._id,
                registerNumber: student.registerNumber,
                studentName: student.studentName,
                githubUsername: student.githubUsername,
                email: student.email,
                emailVerified: false
            }
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This register number or email is already registered"
            });
        }

        console.error("Student registration error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to register student"
        });
    }
};

const verifyStudentEmail = async (req, res) => {
    try {
        const { token } = req.query;

        if (!token || typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token.trim())) {
            return res.status(400).json({
                success: false,
                message: "Invalid verification link"
            });
        }

        const normalizedToken = token.trim();
        const tokenHash = crypto
            .createHash("sha256")
            .update(normalizedToken)
            .digest("hex");

        const student = await Student.findOne({
            emailVerificationTokenHash: tokenHash
        }).select("+emailVerificationTokenHash +emailVerificationExpiresAt");

        if (!student) {
            return res.status(400).json({
                success: false,
                message: "Verification link is invalid or already used"
            });
        }

        if (student.emailVerified) {
            return res.status(200).json({
                success: true,
                message: "Email is already verified. You can now sign in."
            });
        }

        if (
            student.emailVerificationExpiresAt &&
            student.emailVerificationExpiresAt.getTime() <= Date.now()
        ) {
            return res.status(400).json({
                success: false,
                message: "Verification link has expired. Please register again to receive a new link."
            });
        }

        student.emailVerified = true;
        student.emailVerificationTokenHash = undefined;
        student.emailVerificationExpiresAt = undefined;
        await student.save();

        return res.status(200).json({
            success: true,
            message: "Email verified successfully. You can now sign in."
        });
    } catch (error) {
        console.error("Email verification error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to verify email"
        });
    }
};

const studentLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email?.trim() || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Authentication is not configured"
            });
        }

        const student = await Student.findOne({
            email: email.trim().toLowerCase()
        }).select("+passwordHash");

        if (!student || !student.passwordHash || !(await bcrypt.compare(password, student.passwordHash))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (!student.emailVerified) {
            return res.status(403).json({
                success: false,
                message: "Please verify your email before signing in"
            });
        }

        const token = jwt.sign(
            {
                role: "student",
                studentId: student._id.toString(),
                registerNumber: student.registerNumber,
                studentName: student.studentName,
                githubUsername: student.githubUsername,
                email: student.email
            },
            process.env.JWT_SECRET,
            { expiresIn: "8h" }
        );

        return res.status(200).json({
            success: true,
            message: "Student login successful",
            token,
            user: {
                id: student._id,
                role: "student",
                registerNumber: student.registerNumber,
                studentName: student.studentName,
                githubUsername: student.githubUsername,
                githubConnected: Boolean(student.githubConnected),
                githubConnectedAt: student.githubConnectedAt || null,
                email: student.email
            }
        });
    } catch (error) {
        console.error("Student login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to log in"
        });
    }
};

module.exports = {
    studentRegister,
    studentLogin,
    verifyStudentEmail
};
