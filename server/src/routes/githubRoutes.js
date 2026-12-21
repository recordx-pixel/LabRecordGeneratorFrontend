const express = require("express");

const {
    connectGitHub,
    githubCallback,
    getGitHubStatus,
    getGitHubRepositories,
    disconnectGitHub
} = require("../controllers/githubController");

const { requireStudent } = require("../middleware/authMiddleware");

const router = express.Router();

// Initiate GitHub OAuth flow for the authenticated student.
router.get("/connect", requireStudent, connectGitHub);

// GitHub redirects the browser here after authorization.
router.get("/callback", githubCallback);

// Connection management & public repository fetch for the authenticated student.
router.get("/status", requireStudent, getGitHubStatus);
router.get("/repos", requireStudent, getGitHubRepositories);
router.post("/disconnect", requireStudent, disconnectGitHub);

module.exports = router;
