const express = require("express");

const {
    startGoogleAuth,
    googleAuthCallback,
    exchangeGoogleCode,
    completeGoogleSignup
} = require("../controllers/googleAuthController");

const {
    googleAuthLimiter
} = require("../middleware/rateLimitMiddleware");

const router = express.Router();

// Google OAuth sign-up / sign-in (Google-only student authentication)
router.get("/google/start", googleAuthLimiter, startGoogleAuth);
router.get("/google/callback", googleAuthLimiter, googleAuthCallback);
router.post("/google/exchange", googleAuthLimiter, exchangeGoogleCode);
router.post("/google/complete", googleAuthLimiter, completeGoogleSignup);

module.exports = router;
