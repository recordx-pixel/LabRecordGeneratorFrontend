const express = require("express");

const {
    createSubjectRequest,
    getMySubjectRequests,
    getAllSubjectRequests,
    reviewSubjectRequest,
    deleteSubjectRequest
} = require("../controllers/subjectRequestController");

const { requireStudent, requireAdmin } = require("../middleware/authMiddleware");
const { subjectRequestLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

// Student routes
router.post("/", requireStudent, subjectRequestLimiter, createSubjectRequest);
router.get("/mine", requireStudent, getMySubjectRequests);

// Admin routes
router.get("/", requireAdmin, getAllSubjectRequests);
router.patch("/:requestId", requireAdmin, reviewSubjectRequest);
router.delete("/:requestId", requireAdmin, deleteSubjectRequest);

module.exports = router;
