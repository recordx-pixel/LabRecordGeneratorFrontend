const MAX_TRACKED_KEYS = 10000;

const getClientIp = (req) => {
    // Express resolves req.ip safely when "trust proxy" is configured.
    return req.ip || req.socket?.remoteAddress || "unknown";
};

const createRateLimiter = ({
    name = "",
    windowMs = 15 * 60 * 1000,
    max = 15,
    message = "Too many requests. Please try again later.",
    keyGenerator = (req) => getClientIp(req),
    skipSuccessfulRequests = false
} = {}) => {
    const store = new Map(); // key -> { count, resetAt }

    // Periodically evict expired entries without keeping the event loop alive.
    const cleanupTimer = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of store.entries()) {
            if (entry.resetAt <= now) {
                store.delete(key);
            }
        }
    }, Math.max(windowMs, 60 * 1000));
    if (typeof cleanupTimer.unref === "function") {
        cleanupTimer.unref();
    }

    const evictOldestIfFull = () => {
        if (store.size < MAX_TRACKED_KEYS) return;
        const now = Date.now();
        for (const [key, entry] of store.entries()) {
            if (entry.resetAt <= now || store.size >= MAX_TRACKED_KEYS) {
                store.delete(key);
                if (store.size < MAX_TRACKED_KEYS * 0.9) break;
            }
        }
    };

    return (req, res, next) => {
        const now = Date.now();
        const rawKey = keyGenerator(req);
        const key = `${name}:${rawKey}`;

        let entry = store.get(key);
        if (!entry || entry.resetAt <= now) {
            evictOldestIfFull();
            entry = {
                count: 0,
                resetAt: now + windowMs
            };
            store.set(key, entry);
        }

        const remainingBefore = Math.max(0, max - entry.count);
        const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

        if (entry.count >= max) {
            res.setHeader("Retry-After", String(resetSeconds));
            res.setHeader("RateLimit-Limit", String(max));
            res.setHeader("RateLimit-Remaining", "0");
            res.setHeader("RateLimit-Reset", String(resetSeconds));

            const waitMinutes = Math.max(1, Math.ceil(resetSeconds / 60));
            return res.status(429).json({
                success: false,
                message: `${message} Please try again in ${waitMinutes} ${
                    waitMinutes === 1 ? "minute" : "minutes"
                }.`
            });
        }

        entry.count += 1;

        res.setHeader("RateLimit-Limit", String(max));
        res.setHeader("RateLimit-Remaining", String(Math.max(0, remainingBefore - 1)));
        res.setHeader("RateLimit-Reset", String(resetSeconds));

        if (skipSuccessfulRequests) {
            res.on("finish", () => {
                if (res.statusCode < 400) {
                    const current = store.get(key);
                    if (current && current === entry) {
                        current.count = Math.max(0, current.count - 1);
                    }
                }
            });
        }

        return next();
    };
};

// Account-scoped login limiters (prevents brute force without blocking shared campus Wi-Fi).
const adminLoginLimiter = createRateLimiter({
    name: "admin-login",
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "Too many admin login attempts.",
    skipSuccessfulRequests: true,
    keyGenerator: (req) => {
        const username = String(req.body?.username || "").trim().toLowerCase();
        return `${getClientIp(req)}:${username || "anon"}`;
    }
});

const studentLoginAccountLimiter = createRateLimiter({
    name: "student-login-account",
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: "Too many failed login attempts for this account.",
    skipSuccessfulRequests: true,
    keyGenerator: (req) => {
        const email = String(req.body?.email || "").trim().toLowerCase();
        return `${getClientIp(req)}:${email || "anon"}`;
    }
});

const studentLoginIpLimiter = createRateLimiter({
    name: "student-login-ip",
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: "Too many login attempts from this network.",
    skipSuccessfulRequests: true
});

// Strict sign-up limiter to prevent spam and email quota abuse.
const studentRegisterLimiter = createRateLimiter({
    name: "student-register",
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "Too many sign-up attempts from this network."
});

const verifyEmailLimiter = createRateLimiter({
    name: "verify-email",
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: "Too many verification requests."
});

const googleAuthLimiter = createRateLimiter({
    name: "google-auth",
    windowMs: 15 * 60 * 1000,
    max: 25,
    message: "Too many Google authentication requests."
});

const bugReportLimiter = createRateLimiter({
    name: "bug-report",
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: "Too many bug reports submitted from this network."
});

const subjectRequestLimiter = createRateLimiter({
    name: "subject-request",
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "Too many subject requests submitted."
});

module.exports = {
    createRateLimiter,
    adminLoginLimiter,
    studentLoginAccountLimiter,
    studentLoginIpLimiter,
    studentRegisterLimiter,
    verifyEmailLimiter,
    googleAuthLimiter,
    bugReportLimiter,
    subjectRequestLimiter
};
