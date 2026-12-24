
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const Student = require("../models/Student");
const {
    sendVerificationEmail,
    isEmailServiceConfigured,
    getMissingEmailEnvVars
} = require("../services/emailService");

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
            !studentName?.trim() ||
            !email?.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Full name, email and password are required"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters long"
            });
        }

        const normalizedRegisterNumber = registerNumber?.trim() || "";
        const normalizedGithubUsername = githubUsername?.trim() || "";
        const normalizedEmail = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address"
            });
        }

        if (!isEmailServiceConfigured()) {
            console.error(
                "Student registration blocked; missing/invalid email env vars:",
                getMissingEmailEnvVars().join(", ")
            );
            return res.status(500).json({
                success: false,
                message: "Email service is not configured on the server"
            });
        }

        const lookupConditions = [{ email: normalizedEmail }];
        if (normalizedRegisterNumber) {
            lookupConditions.push({ registerNumber: normalizedRegisterNumber });
        }

        const existingStudent = await Student.findOne({
            $or: lookupConditions
        }).select("+passwordHash +emailVerificationTokenHash +emailVerificationExpiresAt");

        let student;

        if (existingStudent) {
            if (existingStudent.emailVerified) {
                return res.status(409).json({
                    success: false,
                    message:
                        normalizedRegisterNumber &&
                        existingStudent.registerNumber === normalizedRegisterNumber
                            ? "This register number is already registered"
                            : "This email address is already registered"
                });
            }

            if (
                normalizedRegisterNumber &&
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
                normalizedRegisterNumber &&
                existingStudent.email === normalizedEmail &&
                existingStudent.registerNumber &&
                existingStudent.registerNumber !== normalizedRegisterNumber
            ) {
                return res.status(409).json({
                    success: false,
                    message: "This email address is associated with another register number"
                });
            }

            // Snapshot previous fields so failed SMTP delivery leaves DB consistent.
            const previousState = {
                studentName: existingStudent.studentName,
                githubUsername: existingStudent.githubUsername,
                email: existingStudent.email,
                passwordHash: existingStudent.passwordHash,
                emailVerified: existingStudent.emailVerified,
                emailVerificationTokenHash: existingStudent.emailVerificationTokenHash,
                emailVerificationExpiresAt: existingStudent.emailVerificationExpiresAt
            };

            const passwordHash = await bcrypt.hash(password, 12);
            const verificationToken = crypto.randomBytes(32).toString("hex");
            const verificationTokenHash = crypto
                .createHash("sha256")
                .update(verificationToken)
                .digest("hex");

            existingStudent.studentName = studentName.trim();
            if (normalizedGithubUsername) {
                existingStudent.githubUsername = normalizedGithubUsername;
            }
            if (normalizedRegisterNumber && !existingStudent.registerNumber) {
                existingStudent.registerNumber = normalizedRegisterNumber;
            }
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
                try {
                    existingStudent.studentName = previousState.studentName;
                    existingStudent.githubUsername = previousState.githubUsername;
                    existingStudent.email = previousState.email;
                    existingStudent.passwordHash = previousState.passwordHash;
                    existingStudent.emailVerified = previousState.emailVerified;
                    existingStudent.emailVerificationTokenHash = previousState.emailVerificationTokenHash;
                    existingStudent.emailVerificationExpiresAt = previousState.emailVerificationExpiresAt;
                    await existingStudent.save();
                } catch (rollbackError) {
                    console.error("Failed to rollback unverified student update:", rollbackError.message);
                }

                console.error("Verification email sending failed (resend):", {
                    studentId: student._id.toString(),
                    error: emailError.message
                });

                return res.status(502).json({
                    success: false,
                    message:
                        emailError.message ||
                        "Unable to send verification email. Please try again later."
                });
            }
        } else {
            const passwordHash = await bcrypt.hash(password, 12);
            const verificationToken = crypto.randomBytes(32).toString("hex");
            const verificationTokenHash = crypto
                .createHash("sha256")
                .update(verificationToken)
                .digest("hex");

            const createData = {
                studentName: studentName.trim(),
                githubUsername: normalizedGithubUsername,
                email: normalizedEmail,
                emailVerified: false,
                emailVerificationTokenHash: verificationTokenHash,
                emailVerificationExpiresAt: new Date(
                    Date.now() + 24 * 60 * 60 * 1000
                ),
                passwordHash
            };
            if (normalizedRegisterNumber) {
                createData.registerNumber = normalizedRegisterNumber;
            }

            student = await Student.create(createData);

            try {
                await sendVerificationEmail({
                    email: student.email,
                    studentName: student.studentName,
                    token: verificationToken
                });
            } catch (emailError) {
                try {
                    await Student.deleteOne({ _id: student._id });
                } catch (cleanupError) {
                    console.error("Failed to delete student after email failure:", cleanupError.message);
                }

                console.error("Verification email sending failed (new):", {
                    studentId: student._id.toString(),
                    error: emailError.message
                });

                return res.status(502).json({
                    success: false,
                    message:
                        emailError.message ||
                        "Unable to send verification email. Please try again later."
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

        // Fail closed when expiry timestamp is missing or past.
        if (
            !student.emailVerificationExpiresAt ||
            student.emailVerificationExpiresAt.getTime() <= Date.now()
        ) {
            return res.status(400).json({
                success: false,
                message: "Verification link has expired. Please register again to receive a new link."
            });
        }

        const verifiedStudent = await Student.findOneAndUpdate(
            {
                _id: student._id,
                emailVerificationTokenHash: tokenHash,
                emailVerificationExpiresAt: { $gt: new Date() }
            },
            {
                $set: { emailVerified: true },
                $unset: {
                    emailVerificationTokenHash: 1,
                    emailVerificationExpiresAt: 1
                }
            },
            { returnDocument: "after" }
        );

        if (!verifiedStudent) {
            return res.status(400).json({
                success: false,
                message: "Verification link is invalid, expired, or already used"
            });
        }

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
