const express = require("express");

const {
    generateRecord,
    generatePdf,
    generateQrCodes
} = require("../controllers/recordController");

const { requireStudentOrAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

// Both students and admins can generate, preview, and download laboratory records.
router.post("/generate", requireStudentOrAdmin, generateRecord);
router.post("/pdf", requireStudentOrAdmin, generatePdf);
router.post("/qr-codes", requireStudentOrAdmin, generateQrCodes);

module.exports = router;
