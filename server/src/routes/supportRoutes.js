const express = require("express");
const mongoose = require("mongoose");
const BugReport = require("../models/BugReport");
const { requireAdmin } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

const bugReportLimiter = createRateLimiter({
    name: "bug-report",
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: "Too many bug reports submitted from this network."
});

const ALLOWED_CATEGORIES = new Set([
    "Authentication",
    "GitHub Connection",
    "Record Matching",
    "PDF Generation",
    "UI / Layout",
    "Other"
]);

const ALLOWED_STATUSES = new Set(["open", "in_progress", "resolved"]);

// Public submission — saved directly to MongoDB for the Admin Console (no email sent).
router.post("/bug-report", bugReportLimiter, async (req, res) => {
    try {
        const title = String(req.body?.title || "").trim().slice(0, 120);
        const description = String(req.body?.description || "").trim().slice(0, 3000);
        const rawCategory = String(req.body?.category || "Other").trim();
        const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : "Other";
        const reporterEmail = String(req.body?.reporterEmail || "").trim().toLowerCase().slice(0, 160);
        const reporterName = String(req.body?.reporterName || "Anonymous").trim().slice(0, 100);
        const reporterRole = String(req.body?.reporterRole || "guest").trim().slice(0, 30);
        const pagePath = String(req.body?.pagePath || "").trim().slice(0, 200);
        const subjectCode = String(req.body?.subjectCode || "").trim().slice(0, 40);
        const viewport = String(req.body?.viewport || "").trim().slice(0, 40);
        const theme = String(req.body?.theme || "").trim().slice(0, 20);
        const userAgent = String(req.headers["user-agent"] || "").trim().slice(0, 240);

        if (!title || title.length < 4) {
            return res.status(400).json({
                success: false,
                message: "Please provide a brief summary of the bug (at least 4 characters)."
            });
        }

        if (!description || description.length < 10) {
            return res.status(400).json({
                success: false,
                message: "Please describe what happened (at least 10 characters)."
            });
        }

        if (reporterEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid contact email address."
            });
        }

        const report = await BugReport.create({
            title,
            category,
            description,
            status: "open",
            reporterEmail,
            reporterName: reporterName || "Anonymous",
            reporterRole: reporterRole || "guest",
            pagePath,
            subjectCode,
            viewport,
            theme,
            userAgent
        });

        return res.status(201).json({
            success: true,
            message: "Bug report sent to the administrator. Thank you for reporting it.",
            reportId: report._id
        });
    } catch (error) {
        console.error("Bug report save failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to submit bug report right now. Please try again shortly."
        });
    }
});

// Admin: list all bug reports with optional status/search filter.
router.get("/bug-reports", requireAdmin, async (req, res) => {
    try {
        const filter = {};
        const statusParam = String(req.query.status || "").trim();
        if (statusParam && statusParam !== "all" && ALLOWED_STATUSES.has(statusParam)) {
            filter.status = statusParam;
        }

        const [reports, allReports] = await Promise.all([
            BugReport.find(filter).sort({ createdAt: -1 }),
            BugReport.find({}, { status: 1 })
        ]);

        const counts = {
            total: allReports.length,
            open: allReports.filter((r) => r.status === "open").length,
            in_progress: allReports.filter((r) => r.status === "in_progress").length,
            resolved: allReports.filter((r) => r.status === "resolved").length
        };

        return res.status(200).json({
            success: true,
            reports,
            counts
        });
    } catch (error) {
        console.error("Failed to fetch bug reports:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load bug reports."
        });
    }
});

// Admin: update status or admin note on a bug report.
router.patch("/bug-reports/:reportId", requireAdmin, async (req, res) => {
    try {
        const { reportId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(reportId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bug report ID."
            });
        }

        const updates = {};
        if (req.body?.status !== undefined) {
            const nextStatus = String(req.body.status).trim();
            if (!ALLOWED_STATUSES.has(nextStatus)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid bug report status."
                });
            }
            updates.status = nextStatus;
        }

        if (req.body?.adminNote !== undefined) {
            updates.adminNote = String(req.body.adminNote || "").trim().slice(0, 1000);
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Nothing to update."
            });
        }

        const report = await BugReport.findByIdAndUpdate(
            reportId,
            { $set: updates },
            { returnDocument: "after", runValidators: true }
        );

        if (!report) {
            return res.status(404).json({
                success: false,
                message: "Bug report not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Bug report updated.",
            report
        });
    } catch (error) {
        console.error("Failed to update bug report:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update bug report."
        });
    }
});

// Admin: delete a bug report.
router.delete("/bug-reports/:reportId", requireAdmin, async (req, res) => {
    try {
        const { reportId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(reportId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bug report ID."
            });
        }

        const deleted = await BugReport.findByIdAndDelete(reportId);
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Bug report not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Bug report deleted."
        });
    } catch (error) {
        console.error("Failed to delete bug report:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to delete bug report."
        });
    }
});

module.exports = router;
