const axios = require("axios");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const Student = require("../models/Student");

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const HANDOFF_CODE_TTL_MS = 2 * 60 * 1000; // 2 minutes
const SIGNUP_TOKEN_EXPIRY = "15m";

// In-memory one-time stores (short-lived; cleaned on write/read).
const pendingStateNonces = new Map(); // nonceHash -> expiresAt
const pendingHandoffCodes = new Map(); // codeHash -> { expiresAt, payload }

const cleanupExpiredEntries = (store) => {
    const now = Date.now();
    for (const [key, value] of store.entries()) {
        const expiresAt = typeof value === "number" ? value : value.expiresAt;
        if (expiresAt <= now) {
            store.delete(key);
        }
    }
};

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

const getClientBaseUrl = () => {
    const raw = process.env.CLIENT_URL || "http://localhost:5173";
    return raw.trim().replace(/\/+$/, "");
};

const isGoogleOAuthConfigured = () => {
    return Boolean(
        process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET &&
        process.env.GOOGLE_CALLBACK_URL &&
        process.env.JWT_SECRET
    );
};

const redirectToAuthPage = (res, params = {}) => {
    const url = new URL(`${getClientBaseUrl()}/`);
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            url.searchParams.set(key, String(value));
        }
    });
    return res.redirect(url.toString());
};

const createHandoffCode = (payload) => {
    cleanupExpiredEntries(pendingHandoffCodes);
    const code = crypto.randomBytes(32).toString("hex");
    pendingHandoffCodes.set(sha256(code), {
        expiresAt: Date.now() + HANDOFF_CODE_TTL_MS,
        payload
    });
    return code;
};

const consumeHandoffCode = (code) => {
    if (!code || typeof code !== "string" || !/^[a-f0-9]{64}$/i.test(code.trim())) {
        return null;
    }
    cleanupExpiredEntries(pendingHandoffCodes);
    const hash = sha256(code.trim());
    const entry = pendingHandoffCodes.get(hash);
    if (!entry) return null;
    pendingHandoffCodes.delete(hash);
    if (entry.expiresAt <= Date.now()) return null;
    return entry.payload;
};

const issueStudentAuthResponse = (student) => {
    const token = jwt.sign(
        {
            role: "student",
            studentId: student._id.toString(),
            registerNumber: student.registerNumber,
            studentName: student.studentName,
            githubUsername: student.githubUsername,
            email: student.email
        },
        process.env.JWT_SECRET,
        { expiresIn: "8h" }
    );

    return {
        token,
        user: {
            id: student._id,
            role: "student",
            registerNumber: student.registerNumber,
            studentName: student.studentName,
            githubUsername: student.githubUsername,
            githubConnected: Boolean(student.githubConnected),
            githubConnectedAt: student.githubConnectedAt || null,
            email: student.email
        }
    };
};

const getAllowedAdminEmails = () => {
    const raw = process.env.ADMIN_GOOGLE_EMAILS || process.env.ADMIN_GOOGLE_EMAIL || "";
    return raw
        .split(/[,\s]+/)
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
};

const startGoogleAuth = async (req, res) => {
    try {
        if (!isGoogleOAuthConfigured()) {
            return res.status(500).json({
                success: false,
                message: "Google sign-in is not configured on the server."
            });
        }

        const requestedRole = req.query?.role === "admin" ? "admin" : "student";
        if (requestedRole === "admin" && getAllowedAdminEmails().length === 0) {
            return res.status(500).json({
                success: false,
                message: "Admin Google sign-in is not configured. Set ADMIN_GOOGLE_EMAILS on the server."
            });
        }

        cleanupExpiredEntries(pendingStateNonces);
        const nonce = crypto.randomBytes(32).toString("hex");
        pendingStateNonces.set(sha256(nonce), Date.now() + OAUTH_STATE_TTL_MS);

        const state = jwt.sign(
            {
                purpose: "google_oauth_state",
                nonce,
                role: requestedRole
            },
            process.env.JWT_SECRET,
            { expiresIn: "10m" }
        );

        const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        authUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID.trim());
        authUrl.searchParams.set("redirect_uri", process.env.GOOGLE_CALLBACK_URL.trim());
        authUrl.searchParams.set("response_type", "code");
        authUrl.searchParams.set("scope", "openid email profile");
        authUrl.searchParams.set("prompt", "select_account");
        authUrl.searchParams.set("state", state);

        return res.status(200).json({
            success: true,
            authorizationUrl: authUrl.toString()
        });
    } catch (error) {
        console.error("Google OAuth start error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to initiate Google sign-in."
        });
    }
};

const googleAuthCallback = async (req, res) => {
    const { code, state, error: oauthError } = req.query;

    try {
        if (oauthError) {
            return redirectToAuthPage(res, {
                google: "error",
                reason: oauthError === "access_denied" ? "access_denied" : "oauth_failed"
            });
        }

        if (!isGoogleOAuthConfigured()) {
            return redirectToAuthPage(res, {
                google: "error",
                reason: "not_configured"
            });
        }

        if (!code || typeof code !== "string" || !state || typeof state !== "string") {
            return redirectToAuthPage(res, {
                google: "error",
                reason: "invalid_request"
            });
        }

        // Validate signed OAuth state and consume one-time nonce.
        let decodedState;
        try {
            decodedState = jwt.verify(state, process.env.JWT_SECRET);
        } catch {
            return redirectToAuthPage(res, {
                google: "error",
                reason: "invalid_state"
            });
        }

        if (decodedState?.purpose !== "google_oauth_state" || !decodedState?.nonce) {
            return redirectToAuthPage(res, {
                google: "error",
                reason: "invalid_state"
            });
        }

        cleanupExpiredEntries(pendingStateNonces);
        const nonceHash = sha256(decodedState.nonce);
        const nonceExpiry = pendingStateNonces.get(nonceHash);
        if (!nonceExpiry || nonceExpiry <= Date.now()) {
            return redirectToAuthPage(res, {
                google: "error",
                reason: "invalid_state"
            });
        }
        pendingStateNonces.delete(nonceHash);

        // Exchange authorization code with Google.
        const tokenResponse = await axios.post(
            "https://oauth2.googleapis.com/token",
            new URLSearchParams({
                code: code.trim(),
                client_id: process.env.GOOGLE_CLIENT_ID.trim(),
                client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
                redirect_uri: process.env.GOOGLE_CALLBACK_URL.trim(),
                grant_type: "authorization_code"
            }).toString(),
            {
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                timeout: 12000
            }
        );

        const accessToken = tokenResponse.data?.access_token;
        if (!accessToken) {
            return redirectToAuthPage(res, {
                google: "error",
                reason: "token_exchange_failed"
            });
        }

        // Fetch verified Google user profile.
        const profileResponse = await axios.get(
            "https://openidconnect.googleapis.com/v1/userinfo",
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`
                },
                timeout: 12000
            }
        );

        const profile = profileResponse.data;
        const googleId = profile?.sub ? String(profile.sub) : "";
        const email = profile?.email ? profile.email.trim().toLowerCase() : "";
        const studentName = (profile?.name || "").trim();

        if (!googleId || !email) {
            return redirectToAuthPage(res, {
                google: "error",
                reason: "profile_fetch_failed"
            });
        }

        if (profile.email_verified !== true) {
            return redirectToAuthPage(res, {
                google: "error",
                reason: "email_not_verified"
            });
        }

        // Admin Google OAuth flow: strictly allow only emails configured in ADMIN_GOOGLE_EMAILS.
        if (decodedState?.role === "admin") {
            const allowedAdminEmails = getAllowedAdminEmails();
            if (allowedAdminEmails.length === 0) {
                return redirectToAuthPage(res, {
                    google: "error",
                    reason: "admin_google_not_configured",
                    role: "admin"
                });
            }

            if (!allowedAdminEmails.includes(email)) {
                console.warn(`Blocked unauthorized admin Google login attempt: ${email}`);
                return redirectToAuthPage(res, {
                    google: "error",
                    reason: "admin_unauthorized",
                    role: "admin"
                });
            }

            const adminUser = {
                role: "admin",
                username: process.env.ADMIN_USERNAME || email.split("@")[0] || "admin",
                email,
                name: studentName || email.split("@")[0] || "Administrator"
            };
            const adminToken = jwt.sign(adminUser, process.env.JWT_SECRET, {
                expiresIn: "8h"
            });

            const handoffCode = createHandoffCode({
                type: "admin_authenticated",
                token: adminToken,
                user: adminUser
            });

            return redirectToAuthPage(res, {
                google: "authenticated",
                role: "admin",
                code: handoffCode
            });
        }

        // Find existing student by googleId or verified email.
        let student = await Student.findOne({
            $or: [{ googleId }, { email }]
        });

        if (student) {
            // Link googleId if not yet linked; ensure email is not linked to a different Google ID.
            if (student.googleId && student.googleId !== googleId) {
                return redirectToAuthPage(res, {
                    google: "error",
                    reason: "email_linked_other_google"
                });
            }

            let updated = false;
            if (!student.googleId) {
                student.googleId = googleId;
                updated = true;
            }
            if (!student.emailVerified) {
                student.emailVerified = true;
                updated = true;
            }
            if (updated) {
                await student.save();
            }

            const authPayload = issueStudentAuthResponse(student);
            const handoffCode = createHandoffCode({
                type: "authenticated",
                ...authPayload
            });

            return redirectToAuthPage(res, {
                google: "authenticated",
                code: handoffCode
            });
        }

        // Create new verified student directly without requiring register number or GitHub at signup.
        const fallbackName = studentName || email.split("@")[0] || "Student";
        student = await Student.create({
            studentName: fallbackName,
            githubUsername: "",
            email,
            googleId,
            emailVerified: true
        });

        const authPayload = issueStudentAuthResponse(student);
        const handoffCode = createHandoffCode({
            type: "authenticated",
            ...authPayload
        });

        return redirectToAuthPage(res, {
            google: "authenticated",
            code: handoffCode
        });
    } catch (error) {
        console.error("Google OAuth callback error:", error.message);
        return redirectToAuthPage(res, {
            google: "error",
            reason: "callback_failed"
        });
    }
};

const exchangeGoogleCode = async (req, res) => {
    try {
        const { code } = req.body;
        const payload = consumeHandoffCode(code);

        if (!payload) {
            return res.status(400).json({
                success: false,
                message: "Google sign-in session expired or was already used. Please try again."
            });
        }

        return res.status(200).json({
            success: true,
            ...payload
        });
    } catch (error) {
        console.error("Google code exchange error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to complete Google sign-in."
        });
    }
};

const completeGoogleSignup = async (req, res) => {
    try {
        const {
            signupToken,
            registerNumber,
            studentName,
            githubUsername
        } = req.body;

        if (!signupToken || typeof signupToken !== "string") {
            return res.status(400).json({
                success: false,
                message: "Google sign-up session is missing. Please try again."
            });
        }

        if (!registerNumber?.trim() || !studentName?.trim() || !githubUsername?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Register number, full name, and GitHub username are required."
            });
        }

        let decoded;
        try {
            decoded = jwt.verify(signupToken, process.env.JWT_SECRET);
        } catch {
            return res.status(401).json({
                success: false,
                message: "Your Google sign-up session expired. Please continue with Google again."
            });
        }

        if (decoded?.purpose !== "google_signup" || !decoded?.googleId || !decoded?.email) {
            return res.status(400).json({
                success: false,
                message: "Invalid Google sign-up session."
            });
        }

        const normalizedRegisterNumber = registerNumber.trim();
        const normalizedEmail = decoded.email.trim().toLowerCase();

        const existing = await Student.findOne({
            $or: [
                { googleId: decoded.googleId },
                { email: normalizedEmail },
                { registerNumber: normalizedRegisterNumber }
            ]
        });

        if (existing) {
            if (existing.googleId === decoded.googleId || existing.email === normalizedEmail) {
                return res.status(409).json({
                    success: false,
                    message: "This Google account is already registered. Please sign in with Google."
                });
            }
            return res.status(409).json({
                success: false,
                message: "This register number is already registered with another account."
            });
        }

        const student = await Student.create({
            registerNumber: normalizedRegisterNumber,
            studentName: studentName.trim(),
            githubUsername: githubUsername.trim(),
            email: normalizedEmail,
            googleId: decoded.googleId,
            emailVerified: true
        });

        const authPayload = issueStudentAuthResponse(student);

        return res.status(201).json({
            success: true,
            message: "Account created with Google.",
            ...authPayload
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This register number or Google account is already registered."
            });
        }
        console.error("Google signup completion error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to create student account."
        });
    }
};

module.exports = {
    startGoogleAuth,
    googleAuthCallback,
    exchangeGoogleCode,
    completeGoogleSignup
};
