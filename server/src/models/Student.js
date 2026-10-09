const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
    {
        registerNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        studentName: {
            type: String,
            required: true,
            trim: true
        },

        githubUsername: {
            type: String,
            required: true,
            trim: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Student", studentSchema);