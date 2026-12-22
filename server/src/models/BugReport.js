const mongoose = require("mongoose");

const bugReportSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120
        },
        category: {
            type: String,
            enum: [
                "Authentication",
                "GitHub Connection",
                "Record Matching",
                "PDF Generation",
                "UI / Layout",
                "Other"
            ],
            default: "Other"
        },
        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 3000
        },
        status: {
            type: String,
            enum: ["open", "in_progress", "resolved"],
            default: "open"
        },
        adminNote: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        reporterName: {
            type: String,
            trim: true,
            maxlength: 100,
            default: "Anonymous"
        },
        reporterEmail: {
            type: String,
            trim: true,
            lowercase: true,
            maxlength: 160,
            default: ""
        },
        reporterRole: {
            type: String,
            trim: true,
            maxlength: 30,
            default: "guest"
        },
        pagePath: {
            type: String,
            trim: true,
            maxlength: 200,
            default: ""
        },
        subjectCode: {
            type: String,
            trim: true,
            maxlength: 40,
            default: ""
        },
        viewport: {
            type: String,
            trim: true,
            maxlength: 40,
            default: ""
        },
        theme: {
            type: String,
            trim: true,
            maxlength: 20,
            default: ""
        },
        userAgent: {
            type: String,
            trim: true,
            maxlength: 240,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

bugReportSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("BugReport", bugReportSchema);
