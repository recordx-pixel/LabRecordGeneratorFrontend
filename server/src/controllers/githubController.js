const axios = require("axios");
const crypto = require("crypto");

const Student = require("../models/Student");
const {
    getUserRepositories,
    clearUserRepositoryCache,
    encryptToken,
    decryptToken
} = require("../services/githubService");

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const STATE_HEX_PATTERN = /^[a-f0-9]{64}$/i;

const getClientBaseUrl = () => {
    const raw = process.env.CLIENT_URL || "http://localhost:5173";
    return raw.replace(/\/+$/, "");
};

const hashOAuthState = (state) => {
    return crypto.createHash("sha256").update(state).digest("hex");
};

const redirectToStudentPortal = (res, params = {}) => {
    const url = new URL(`${getClientBaseUrl()}/student`);
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            url.searchParams.set(key, String(value));
        }
    });
    return res.redirect(url.toString());
};

const isGitHubOAuthConfigured = () => {
    return Boolean(
        process.env.GITHUB_CLIENT_ID &&
        process.env.GITHUB_CLIENT_SECRET &&
        process.env.GITHUB_CALLBACK_URL
    );
};

const connectGitHub = async (req, res) => {
    try {
        if (!isGitHubOAuthConfigured()) {
            return res.status(500).json({
                success: false,
                message: "GitHub OAuth is not configured on the server"
            });
        }

        const state = crypto.randomBytes(32).toString("hex");
        const stateHash = hashOAuthState(state);
        const expiresAt = new Date(Date.now() + OAUTH_STATE_TTL_MS);

        const student = await Student.findByIdAndUpdate(
            req.student.studentId,
            {
                githubOAuthStateHash: stateHash,
                githubOAuthStateExpiresAt: expiresAt
            },
            { returnDocument: "after" }
        );

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student account not found"
            });
        }

        const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
        authorizeUrl.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID);
        authorizeUrl.searchParams.set("redirect_uri", process.env.GITHUB_CALLBACK_URL);
        // Request read-only profile access only; never request private repo scope.
        authorizeUrl.searchParams.set("scope", "read:user");
        authorizeUrl.searchParams.set("state", state);

        return res.status(200).json({
            success: true,
            authorizationUrl: authorizeUrl.toString()
        });
    } catch (error) {
        console.error("GitHub connect error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to initiate GitHub connection"
        });
    }
};

const githubCallback = async (req, res) => {
    const { code, state, error: oauthError } = req.query;

    try {
        if (typeof state === "string" && STATE_HEX_PATTERN.test(state.trim()) && oauthError) {
            const stateHash = hashOAuthState(state.trim());
            await Student.updateOne(
                { githubOAuthStateHash: stateHash },
                {
                    $unset: {
                        githubOAuthStateHash: 1,
                        githubOAuthStateExpiresAt: 1
                    }
                }
            );
            return redirectToStudentPortal(res, {
                github: "error",
                reason: oauthError === "access_denied" ? "access_denied" : "oauth_failed"
            });
        }

        if (!isGitHubOAuthConfigured()) {
            return redirectToStudentPortal(res, {
                github: "error",
                reason: "not_configured"
            });
        }

        if (
            !code ||
            typeof code !== "string" ||
            !state ||
            typeof state !== "string" ||
            !STATE_HEX_PATTERN.test(state.trim())
        ) {
            return redirectToStudentPortal(res, {
                github: "error",
                reason: "invalid_request"
            });
        }

        const stateHash = hashOAuthState(state.trim());

        // Atomically verify existence, check expiry, and consume the one-time state.
        const student = await Student.findOneAndUpdate(
            {
                githubOAuthStateHash: stateHash,
                githubOAuthStateExpiresAt: { $gt: new Date() }
            },
            {
                $unset: {
                    githubOAuthStateHash: 1,
                    githubOAuthStateExpiresAt: 1
                }
            },
            { returnDocument: "after" }
        );

        if (!student) {
            return redirectToStudentPortal(res, {
                github: "error",
                reason: "invalid_state"
            });
        }

        // Exchange authorization code for GitHub OAuth access token.
        const tokenResponse = await axios.post(
            "https://github.com/login/oauth/access_token",
            {
                client_id: process.env.GITHUB_CLIENT_ID,
                client_secret: process.env.GITHUB_CLIENT_SECRET,
                code: code.trim(),
                redirect_uri: process.env.GITHUB_CALLBACK_URL
            },
            {
                headers: {
                    Accept: "application/json"
                }
            }
        );

        const accessToken = tokenResponse.data?.access_token;

        if (!accessToken || tokenResponse.data?.error) {
            console.error(
                "GitHub token exchange failed:",
                tokenResponse.data?.error || "Missing access token"
            );
            return redirectToStudentPortal(res, {
                github: "error",
                reason: "token_exchange_failed"
            });
        }

        // Verify the authenticated GitHub identity.
        const userResponse = await axios.get("https://api.github.com/user", {
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: `Bearer ${accessToken}`,
                "X-GitHub-Api-Version": "2022-11-28"
            }
        });

        const githubUser = userResponse.data;

        if (!githubUser?.id || !githubUser?.login) {
            return redirectToStudentPortal(res, {
                github: "error",
                reason: "profile_fetch_failed"
            });
        }

        const githubIdStr = String(githubUser.id);

        // Prevent linking the same GitHub account to multiple students.
        const existingLinkedStudent = await Student.findOne({
            githubId: githubIdStr,
            _id: { $ne: student._id }
        });

        if (existingLinkedStudent) {
            return redirectToStudentPortal(res, {
                github: "error",
                reason: "already_linked"
            });
        }

        const previousUsername = student.githubUsername;

        student.githubId = githubIdStr;
        student.githubUsername = githubUser.login;
        student.githubConnected = true;
        student.githubConnectedAt = new Date();
        student.githubAccessToken = encryptToken(accessToken);

        await student.save();

        clearUserRepositoryCache(previousUsername);
        clearUserRepositoryCache(githubUser.login);

        return redirectToStudentPortal(res, {
            github: "connected"
        });
    } catch (error) {
        if (error.code === 11000) {
            return redirectToStudentPortal(res, {
                github: "error",
                reason: "already_linked"
            });
        }

        console.error("GitHub OAuth callback error:", error.message);
        return redirectToStudentPortal(res, {
            github: "error",
            reason: "callback_failed"
        });
    }
};

const getGitHubStatus = async (req, res) => {
    try {
        const student = await Student.findById(req.student.studentId);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student account not found"
            });
        }

        return res.status(200).json({
            success: true,
            github: {
                connected: Boolean(student.githubConnected),
                username: student.githubUsername || "",
                connectedAt: student.githubConnectedAt || null
            }
        });
    } catch (error) {
        console.error("GitHub status error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve GitHub connection status"
        });
    }
};

const getGitHubRepositories = async (req, res) => {
    try {
        const student = await Student.findById(req.student.studentId).select(
            "+githubAccessToken"
        );

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student account not found"
            });
        }

        if (!student.githubConnected || !student.githubUsername) {
            return res.status(400).json({
                success: false,
                message: "Connect your GitHub account first to fetch repositories."
            });
        }

        const accessToken = decryptToken(student.githubAccessToken);
        const forceRefresh = req.query.forceRefresh === "true";

        const repositories = await getUserRepositories(student.githubUsername, {
            forceRefresh,
            accessToken
        });

        return res.status(200).json({
            success: true,
            username: student.githubUsername,
            repositories
        });
    } catch (error) {
        if (error.code === "GITHUB_TOKEN_INVALID") {
            await Student.findByIdAndUpdate(req.student.studentId, {
                githubConnected: false,
                githubConnectedAt: null,
                $unset: { githubAccessToken: 1 }
            });
            return res.status(401).json({
                success: false,
                message: error.message
            });
        }

        console.error("Fetch student repositories error:", error.message);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch public repositories"
        });
    }
};

const disconnectGitHub = async (req, res) => {
    try {
        const student = await Student.findById(req.student.studentId);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student account not found"
            });
        }

        const previousUsername = student.githubUsername;

        await Student.findByIdAndUpdate(req.student.studentId, {
            githubConnected: false,
            githubConnectedAt: null,
            $unset: {
                githubId: 1,
                githubAccessToken: 1,
                githubOAuthStateHash: 1,
                githubOAuthStateExpiresAt: 1
            }
        });

        clearUserRepositoryCache(previousUsername);

        return res.status(200).json({
            success: true,
            message: "GitHub account disconnected successfully"
        });
    } catch (error) {
        console.error("GitHub disconnect error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to disconnect GitHub account"
        });
    }
};

module.exports = {
    connectGitHub,
    githubCallback,
    getGitHubStatus,
    getGitHubRepositories,
    disconnectGitHub
};
