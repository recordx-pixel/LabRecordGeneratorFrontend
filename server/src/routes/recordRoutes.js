const express = require("express");

const {
    generateRecord,
    generatePdf
} = require("../controllers/recordController");

const { requireStudent } = require("../middleware/authMiddleware");

const router = express.Router();

// Students must log in before generating a record.
router.post("/generate", requireStudent, generateRecord);

// Students must log in before downloading a record PDF.
router.post("/pdf", requireStudent, generatePdf);

module.exports = router;