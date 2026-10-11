const express = require("express");

const {
    getSubjects,
    createSubject,
    updateSubject,
    deleteSubject
} = require("../controllers/subjectController");

const { requireAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

// Public: students can view subjects
router.get("/", getSubjects);

// Admin only: subject management
router.post("/", requireAdmin, createSubject);
router.put("/:subjectId", requireAdmin, updateSubject);
router.delete("/:subjectId", requireAdmin, deleteSubject);

module.exports = router;
