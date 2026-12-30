const Student = require("../models/Student");

const getStudents = async (req, res) => {
    try {
        const students = await Student.find().sort({
            registerNumber: 1
        });

        res.json({
            success: true,
            students
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const createStudent = async (req, res) => {
    try {
        const {
            registerNumber,
            studentName,
            githubUsername
        } = req.body;

        if (!registerNumber || !studentName || !githubUsername) {
            return res.status(400).json({
                success: false,
                message:
                    "Register number, student name and GitHub username are required"
            });
        }

        const student = await Student.create({
            registerNumber,
            studentName,
            githubUsername
        });

        res.status(201).json({
            success: true,
            message: "Student created successfully",
            student
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};  

const updateStudent = async (req, res) => {
    try {
        const { registerNumber, studentName, githubUsername } = req.body;

        if (!registerNumber || !studentName || !githubUsername) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const student = await Student.findByIdAndUpdate(
            req.params.studentId,
            {
                registerNumber,
                studentName,
                githubUsername
            },
            {
                returnDocument: 'after',
                runValidators: true
            }
        );

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.json({
            success: true,
            message: "Student updated successfully",
            student
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const deleteStudent = async (req, res) => {
    try {
        const student = await Student.findByIdAndDelete(req.params.studentId);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.json({
            success: true,
            message: "Student deleted successfully"
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const serializeStudentProfile = (student) => ({
    id: student._id,
    studentName: student.studentName || "",
    registerNumber: student.registerNumber || "",
    githubUsername: student.githubUsername || "",
    email: student.email || "",
    department: student.department || "",
    year: student.year || "",
    phone: student.phone || "",
    githubConnected: Boolean(student.githubConnected),
    emailVerified: Boolean(student.emailVerified)
});

const getMyProfile = async (req, res) => {
    try {
        const student = await Student.findById(req.student.studentId);
        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student account not found"
            });
        }

        return res.json({
            success: true,
            student: serializeStudentProfile(student)
        });
    } catch (error) {
        console.error("Get my student profile error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load student profile"
        });
    }
};

const updateMyProfile = async (req, res) => {
    try {
        const student = await Student.findById(req.student.studentId);
        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student account not found"
            });
        }

        const studentName = String(req.body?.studentName ?? student.studentName ?? "").trim().slice(0, 120);
        const registerNumber = String(req.body?.registerNumber ?? student.registerNumber ?? "").trim().slice(0, 40);
        const githubUsername = String(req.body?.githubUsername ?? student.githubUsername ?? "").trim().slice(0, 60);
        const department = String(req.body?.department ?? student.department ?? "").trim().slice(0, 100);
        const year = String(req.body?.year ?? student.year ?? "").trim().slice(0, 20);
        const phone = String(req.body?.phone ?? student.phone ?? "").trim().slice(0, 25);

        if (!studentName) {
            return res.status(400).json({
                success: false,
                message: "Student name is required"
            });
        }

        if (registerNumber && registerNumber !== student.registerNumber) {
            const existing = await Student.findOne({
                registerNumber,
                _id: { $ne: student._id }
            });
            if (existing) {
                return res.status(409).json({
                    success: false,
                    message: "This register number is already linked to another student account"
                });
            }
        }

        student.studentName = studentName;
        if (registerNumber) {
            student.registerNumber = registerNumber;
        }
        student.githubUsername = githubUsername;
        student.department = department;
        student.year = year;
        student.phone = phone;

        await student.save();

        return res.json({
            success: true,
            message: "Student profile saved successfully",
            student: serializeStudentProfile(student)
        });
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This register number is already linked to another student account"
            });
        }
        console.error("Update my student profile error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to save student profile"
        });
    }
};

module.exports = {
    getStudents,
    createStudent,
    updateStudent,
    deleteStudent,
    getMyProfile,
    updateMyProfile
};