const express = require("express");
const {
    generateRecord,
    generatePdf
} = require("../controllers/recordController");


const router = express.Router();

router.post("/generate", generateRecord);
router.post("/pdf", generatePdf);

module.exports = router;