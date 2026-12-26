const express = require("express");

const {
    generateRecord,
    generatePdf,
    generateQrCodes
} = require("../controllers/recordController");

const { requireStudent } = require("../middleware/authMiddleware");

const router = express.Router();

// Students must log in before generating a record.
router.post("/generate", requireStudent, generateRecord);

// Students must log in before downloading a record PDF.
router.post("/pdf", requireStudent, generatePdf);

// Generate scannable QR code data URLs matching pdfService.js options.
router.post("/qr-codes", requireStudent, generateQrCodes);

module.exports = router;