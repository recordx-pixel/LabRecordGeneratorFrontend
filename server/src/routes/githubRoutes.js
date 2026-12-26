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

const { requireStudentOrAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

// Initiate GitHub OAuth flow for connecting a first or additional account (student or admin).
router.get("/connect", requireStudentOrAdmin, connectGitHub);

// GitHub redirects the browser here after authorization.
router.get("/callback", githubCallback);

// Connection management & public repository fetch across connected accounts.
router.get("/status", requireStudentOrAdmin, getGitHubStatus);
router.get("/repos", requireStudentOrAdmin, getGitHubRepositories);
router.get("/repos/:owner/:repo/files", requireStudentOrAdmin, getGitHubRepositoryFiles);
router.post("/fork", requireStudentOrAdmin, forkGitHubRepositories);
router.post("/accounts/:githubId/primary", requireStudentOrAdmin, setPrimaryGitHubAccount);
router.delete("/accounts/:githubId", requireStudentOrAdmin, removeGitHubAccount);
router.post("/disconnect", requireStudentOrAdmin, disconnectGitHub);

module.exports = router;
