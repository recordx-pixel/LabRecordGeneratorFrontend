const express = require("express");

const {
    studentRegister,
    studentLogin,
    verifyStudentEmail
} = require("../controllers/studentAuthController");

const {
    startGoogleAuth,
    googleAuthCallback,
    exchangeGoogleCode,
    completeGoogleSignup
} = require("../controllers/googleAuthController");

const router = express.Router();

router.post("/register", studentRegister);
router.post("/login", studentLogin);
router.get("/verify-email", verifyStudentEmail);

// Google OAuth sign-up / sign-in
router.get("/google/start", startGoogleAuth);
router.get("/google/callback", googleAuthCallback);
router.post("/google/exchange", exchangeGoogleCode);
router.post("/google/complete", completeGoogleSignup);

module.exports = router;
