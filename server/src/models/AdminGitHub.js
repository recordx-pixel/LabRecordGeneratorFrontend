const mongoose = require("mongoose");

const adminGitHubAccountSchema = new mongoose.Schema(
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
        accessToken: {
            type: String,
            select: false
        },
        connectedAt: {
            type: Date,
            default: Date.now
        },
        isPrimary: {
            type: Boolean,
            default: false
        }
    },
    { _id: false }
);

const adminGitHubSchema = new mongoose.Schema(
    {
        adminKey: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            default: "admin"
        },
        githubUsername: {
            type: String,
            default: "",
            trim: true
        },
        githubId: {
            type: String,
            trim: true
        },
        githubAccessToken: {
            type: String,
            select: false
        },
        githubConnected: {
            type: Boolean,
            default: false
        },
        githubConnectedAt: {
            type: Date,
            default: null
        },
        githubAccounts: {
            type: [adminGitHubAccountSchema],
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
            default: "redirect"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("AdminGitHub", adminGitHubSchema);
