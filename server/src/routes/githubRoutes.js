const express = require("express");

const {
    connectGitHub,
    githubCallback,
    getGitHubStatus,
    getGitHubRepositories,
    getGitHubRepositoryFiles,
    forkGitHubRepositories,
    setPrimaryGitHubAccount,
    removeGitHubAccount,
    disconnectGitHub
} = require("../controllers/githubController");

const { requireStudent } = require("../middleware/authMiddleware");

const router = express.Router();

// Initiate GitHub OAuth flow for connecting a first or additional account.
router.get("/connect", requireStudent, connectGitHub);

// GitHub redirects the browser here after authorization.
router.get("/callback", githubCallback);

// Connection management & public repository fetch across connected accounts.
router.get("/status", requireStudent, getGitHubStatus);
router.get("/repos", requireStudent, getGitHubRepositories);
router.get("/repos/:owner/:repo/files", requireStudent, getGitHubRepositoryFiles);
router.post("/fork", requireStudent, forkGitHubRepositories);
router.post("/accounts/:githubId/primary", requireStudent, setPrimaryGitHubAccount);
router.delete("/accounts/:githubId", requireStudent, removeGitHubAccount);
router.post("/disconnect", requireStudent, disconnectGitHub);

module.exports = router;
