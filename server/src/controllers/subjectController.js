const Subject = require("../models/Subject");

const getSubjects = async (req, res) => {
    try {
        const subjects = await Subject.find().sort({
            subjectCode: 1
        });

        res.json({
            success: true,
            subjects
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const createSubject = async (req, res) => {
    try {
        const { subjectCode, subjectName } = req.body;

        const subject = await Subject.create({
            subjectCode,
            subjectName
        });

        res.status(201).json({
            success: true,
            message: "Subject created successfully",
            subject
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const updateSubject = async (req, res) => {
    try {
        const { subjectCode, subjectName } = req.body;

        if (!subjectCode || !subjectName) {
            return res.status(400).json({
                success: false,
                message: "Subject code and subject name are required"
            });
        }

        const subject = await Subject.findByIdAndUpdate(
            req.params.subjectId,
            {
                subjectCode,
                subjectName
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!subject) {
            return res.status(404).json({
                success: false,
                message: "Subject not found"
            });
        }

        res.json({
            success: true,
            message: "Subject updated successfully",
            subject
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const deleteSubject = async (req, res) => {
    try {
        const subject = await Subject.findByIdAndDelete(
            req.params.subjectId
        );

        if (!subject) {
            return res.status(404).json({
                success: false,
                message: "Subject not found"
            });
        }

        res.json({
            success: true,
            message: "Subject deleted successfully"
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
    getSubjects,
    createSubject,
    updateSubject,
    deleteSubject
};
