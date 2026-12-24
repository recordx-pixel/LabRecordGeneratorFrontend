const express = require("express");

const {
    submitBugReport,
    getBugReports,
    updateBugReport,
    deleteBugReport
} = require("../controllers/supportController");

const { requireAdmin } = require("../middleware/authMiddleware");
const { bugReportLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

// Public submission — saved to MongoDB for the Admin Console.
router.post("/bug-report", bugReportLimiter, submitBugReport);

// Admin bug report management.
router.get("/bug-reports", requireAdmin, getBugReports);
router.patch("/bug-reports/:reportId", requireAdmin, updateBugReport);
router.delete("/bug-reports/:reportId", requireAdmin, deleteBugReport);

module.exports = router;
