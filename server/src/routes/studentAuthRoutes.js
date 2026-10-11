
const express = require("express");

const {
    studentRegister,
    studentLogin,
    verifyStudentEmail
} = require("../controllers/studentAuthController");

const router = express.Router();

router.post("/register", studentRegister);
router.post("/login", studentLogin);
router.get("/verify-email", verifyStudentEmail);

module.exports = router;
