const mongoose = require("mongoose");

const experimentSchema = new mongoose.Schema(
    {
        subjectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Subject",
            required: true
        },

        experimentNumber: {
            type: Number,
            required: true
        },

        experimentTitle: {
            type: String,
            required: true,
            trim: true
        },

        githubUrl: {
            type: String,
            required: true,
            trim: true
        },

        repositoryName: {
            type: String,
            required: true,
            trim: true
        },

        exactRepoNames: {
            type: [String],
            default: []
        },

        isRepo: {
            type: Boolean,
            default: true
        },

        isFile: {
            type: Boolean,
            default: false
        },

        filePath: {
            type: String,
            default: "",
            trim: true
        },

        readmeContent: {
            type: String,
            default: ""
        },

        readmeFileName: {
            type: String,
            default: "",
            trim: true
        },

        readmeHeadings: {
            type: [String],
            default: []
        },

        readmeTokens: {
            type: [String],
            default: []
        }
    },
    {
        timestamps: true
    }
);

experimentSchema.index(
    {
        subjectId: 1,
        experimentNumber: 1
    },
    {
        unique: true
    }
);

module.exports = mongoose.model("Experiment", experimentSchema);