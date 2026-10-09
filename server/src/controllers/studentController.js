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

module.exports = {
    getStudents,
    createStudent,
    updateStudent,
    deleteStudent
};