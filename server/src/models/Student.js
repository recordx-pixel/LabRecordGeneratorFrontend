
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

        githubAccounts: {
            type: [
                {
                    githubId: {
                        type: String,
                        required: true,
                        trim: true
                    },
                    username: {
                        type: String,
                        required: true,
                        trim: true
                    },
                    avatarUrl: {
                        type: String,
                        trim: true,
                        default: ""
                    },
                    connectedAt: {
                        type: Date,
                        default: Date.now
                    },
                    isPrimary: {
                        type: Boolean,
                        default: false
                    },
                    accessToken: {
                        type: String,
                        select: false
                    }
                }
            ],
            default: []
        },

        githubOAuthStateHash: {
            type: String,
            select: false
        },

        githubOAuthStateExpiresAt: {
            type: Date,
            select: false
        },

        githubOAuthMode: {
            type: String,
            enum: ["redirect", "copy_link"],
            default: "redirect",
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

