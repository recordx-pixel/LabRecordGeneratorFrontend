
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
        },

        githubId: {
            type: String,
            trim: true,
            unique: true,
            sparse: true
        },

        googleId: {
            type: String,
            trim: true,
            unique: true,
            sparse: true
        },

        githubConnected: {
            type: Boolean,
            default: false
        },

        githubConnectedAt: {
            type: Date,
            default: null
        },

        githubAccessToken: {
            type: String,
            select: false
        },

        githubOAuthStateHash: {
            type: String,
            select: false
        },

        githubOAuthStateExpiresAt: {
            type: Date,
            select: false
        },

        email: {
            type: String,
            trim: true,
            lowercase: true,
            unique: true,
            sparse: true
        },

        emailVerified: {
            type: Boolean,
            default: false
        },

        emailVerificationTokenHash: {
            type: String,
            select: false
        },

        emailVerificationExpiresAt: {
            type: Date,
            select: false
        },

        passwordHash: {
            type: String,
            select: false
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Student", studentSchema);

