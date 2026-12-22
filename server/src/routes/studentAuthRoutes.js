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

const {
    studentRegisterLimiter,
    studentLoginIpLimiter,
    studentLoginAccountLimiter,
    verifyEmailLimiter,
    googleAuthLimiter
} = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.post("/register", studentRegisterLimiter, studentRegister);
router.post("/login", studentLoginIpLimiter, studentLoginAccountLimiter, studentLogin);
router.get("/verify-email", verifyEmailLimiter, verifyStudentEmail);

// Google OAuth sign-up / sign-in
router.get("/google/start", googleAuthLimiter, startGoogleAuth);
router.get("/google/callback", googleAuthLimiter, googleAuthCallback);
router.post("/google/exchange", googleAuthLimiter, exchangeGoogleCode);
router.post("/google/complete", googleAuthLimiter, completeGoogleSignup);

module.exports = router;
