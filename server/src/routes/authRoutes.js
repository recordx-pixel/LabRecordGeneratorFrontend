
const express = require("express");
const { adminLogin } = require("../controllers/authController");
const { adminLoginLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.post("/login", adminLoginLimiter, adminLogin);

module.exports = router;
