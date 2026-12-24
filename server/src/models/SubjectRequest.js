const mongoose = require("mongoose");

const requestedExperimentSchema = new mongoose.Schema(
    {
        experimentNumber: {
            type: Number,
            required: true,
            min: 1
        },
        experimentTitle: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200
        },
        githubUrl: {
            type: String,
            trim: true,
            maxlength: 400,
            default: ""
        }
    },
    { _id: false }
);

const subjectRequestSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Student",
            required: true
        },
        registerNumber: {
            type: String,
            required: true,
            trim: true
        },
        studentName: {
            type: String,
            required: true,
            trim: true
        },
        studentEmail: {
            type: String,
            trim: true,
            lowercase: true,
            default: ""
        },
        subjectCode: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
            maxlength: 30
        },
        subjectName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160
        },
        experiments: {
            type: [requestedExperimentSchema],
            default: []
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending"
        },
        adminNote: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        reviewedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

subjectRequestSchema.index({ studentId: 1, createdAt: -1 });
subjectRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("SubjectRequest", subjectRequestSchema);
