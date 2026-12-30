const axios = require("axios");
const crypto = require("crypto");

const Student = require("../models/Student");
const AdminGitHub = require("../models/AdminGitHub");
const {
    getUserRepositories,
    getRepositoryMarkdownFiles,
    forkRepository,
    clearUserRepositoryCache,
    encryptToken,
    decryptToken
} = require("../services/githubService");

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const TEMP_FRIEND_ACCOUNT_TTL_MS = 10 * 60 * 1000; // 10 minutes auto-removal for security
const STATE_HEX_PATTERN = /^[a-f0-9]{64}$/i;
const MAX_GITHUB_ACCOUNTS = 5;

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

const redirectToAdminPortal = (res, params = {}) => {
    const url = new URL(`${getClientBaseUrl()}/admin`);
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            url.searchParams.set(key, String(value));
        }
    });
    return res.redirect(url.toString());
};

const findGitHubOwnerDoc = async (req, selectFields = "") => {
    if (req.student?.studentId) {
        const query = Student.findById(req.student.studentId);
        return selectFields ? query.select(selectFields) : query;
    }
    if (req.user?.role === "admin") {
        const adminKey = req.user.username || "admin";
        await AdminGitHub.findOneAndUpdate(
            { adminKey },
            { $setOnInsert: { adminKey } },
            { upsert: true, returnDocument: "after" }
        );
        const query = AdminGitHub.findOne({ adminKey });
        return selectFields ? query.select(selectFields) : query;
    }
    return null;
};

const escapeHtml = (value) =>
    String(value || "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

const renderCopyLinkResultPage = (res, { ok, title, message }) => {
    const safeTitle = escapeHtml(title);
    const safeMessage = escapeHtml(message);
    const accent = ok ? "#15803d" : "#b91c1c";
    const accentBg = ok ? "#f0fdf4" : "#fef2f2";
    const accentBorder = ok ? "#bbf7d0" : "#fecaca";
    const returnUrl = escapeHtml(`${getClientBaseUrl()}/student`);

    res.status(ok ? 200 : 400).setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} — RecordX</title>
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f4f6f9; color: #0f172a; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; }
    .card { width: 100%; max-width: 440px; background: #fff; border: 1px solid #dde3ea; border-radius: 12px; padding: 32px 28px; text-align: center; box-shadow: 0 2px 8px rgba(15,23,42,0.06); }
    .badge { display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 999px; background: ${accentBg}; border: 1px solid ${accentBorder}; color: ${accent}; font-size: 22px; font-weight: 700; margin-bottom: 16px; }
    h1 { font-size: 20px; font-weight: 700; margin: 0 0 8px; }
    p { font-size: 14px; color: #475569; line-height: 1.55; margin: 0 0 18px; }
    .note { font-size: 12px; color: #64748b; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; margin-bottom: 20px; }
    a { display: inline-block; padding: 10px 18px; border-radius: 8px; background: #1b365d; color: #fff; text-decoration: none; font-size: 14px; font-weight: 600; }
    a:hover { background: #142a4a; }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge">${ok ? "&#10003;" : "!"}</div>
    <h1>${safeTitle}</h1>
    <p>${safeMessage}</p>
    <div class="note">${ok ? "You can safely close this tab and switch back to your RecordX window. Your connected accounts will refresh automatically." : "Close this tab and generate a fresh connect link from your RecordX dashboard."}</div>
    <a href="${returnUrl}">Open RecordX</a>
  </main>
</body>
</html>`);
};

const finishCallback = (res, isCopyLink, { ok, title, message, redirectParams }) => {
    if (isCopyLink) {
        return renderCopyLinkResultPage(res, { ok, title, message });
    }
    return redirectToStudentPortal(res, redirectParams);
};

const isGitHubOAuthConfigured = () => {
    return Boolean(
        process.env.GITHUB_CLIENT_ID &&
        process.env.GITHUB_CLIENT_SECRET &&
        process.env.GITHUB_CALLBACK_URL
    );
};

// Backfill legacy single-account fields into githubAccounts in memory when present.
const getNormalizedAccounts = (student) => {
    const accounts = Array.isArray(student.githubAccounts)
        ? student.githubAccounts.map((acc) => ({
              githubId: acc.githubId,
              username: acc.username,
              avatarUrl: acc.avatarUrl || "",
              connectedAt: acc.connectedAt || null,
              isPrimary: Boolean(acc.isPrimary),
              isTemporary: Boolean(acc.isTemporary),
              expiresAt: acc.expiresAt || null,
              accessToken: acc.accessToken
          }))
        : [];

    if (
        accounts.length === 0 &&
        student.githubConnected &&
        student.githubId &&
        student.githubUsername
    ) {
        accounts.push({
            githubId: student.githubId,
            username: student.githubUsername,
            avatarUrl: "",
            connectedAt: student.githubConnectedAt || new Date(),
            isPrimary: true,
            accessToken: student.githubAccessToken
        });
    }

    if (accounts.length > 0 && !accounts.some((acc) => acc.isPrimary)) {
        accounts[0].isPrimary = true;
    }

    return accounts;
};

const serializeAccounts = (accounts) =>
    accounts.map((acc) => ({
        githubId: acc.githubId,
        username: acc.username,
        avatarUrl: acc.avatarUrl || "",
        connectedAt: acc.connectedAt || null,
        isPrimary: Boolean(acc.isPrimary),
        isTemporary: Boolean(acc.isTemporary),
        expiresAt: acc.expiresAt ? new Date(acc.expiresAt).toISOString() : null
    }));

/**
 * Security guard: automatically remove temporary friend GitHub accounts
 * whose 10-minute TTL has expired and clear their cached repositories.
 */
const pruneExpiredTemporaryAccounts = async (ownerDoc) => {
    const accounts = getNormalizedAccounts(ownerDoc);
    const now = Date.now();
    const expired = accounts.filter(
        (acc) => acc.isTemporary && acc.expiresAt && new Date(acc.expiresAt).getTime() <= now
    );

    if (expired.length === 0) {
        return accounts;
    }

    const active = accounts.filter(
        (acc) => !(acc.isTemporary && acc.expiresAt && new Date(acc.expiresAt).getTime() <= now)
    );
    syncLegacyFieldsFromAccounts(ownerDoc, active);
    await ownerDoc.save();
    expired.forEach((acc) => clearUserRepositoryCache(acc.username));
    return active;
};

const syncLegacyFieldsFromAccounts = (student, accounts) => {
    student.githubAccounts = accounts;

    if (accounts.length === 0) {
        student.githubConnected = false;
        student.githubConnectedAt = null;
        student.githubId = undefined;
        student.githubAccessToken = undefined;
        return;
    }

    const primary = accounts.find((acc) => acc.isPrimary) || accounts[0];
    primary.isPrimary = true;
    student.githubConnected = true;
    student.githubId = primary.githubId;
    student.githubUsername = primary.username;
    student.githubConnectedAt = primary.connectedAt || new Date();
    student.githubAccessToken = primary.accessToken;
};

const fetchCombinedRepositoriesForStudent = async (
    student,
    { forceRefresh = false, filterGithubId = null } = {}
) => {
    const allAccounts = getNormalizedAccounts(student);
    const targetAccounts = filterGithubId
        ? allAccounts.filter((acc) => acc.githubId === filterGithubId)
        : allAccounts;

    if (targetAccounts.length === 0) {
        return {
            repositories: [],
            invalidAccountIds: [],
            accountErrors: []
        };
    }

    const settled = await Promise.allSettled(
        targetAccounts.map(async (account) => {
            const accessToken = decryptToken(account.accessToken);
            const repos = await getUserRepositories(account.username, {
                forceRefresh,
                accessToken
            });
            return {
                account,
                repos: repos.map((repo) => ({
                    ...repo,
                    ownerUsername: account.username,
                    ownerGithubId: account.githubId
                }))
            };
        })
    );

    const seenUrls = new Set();
    const repositories = [];
    const invalidAccountIds = [];
    const accountErrors = [];

    settled.forEach((result, idx) => {
        const account = targetAccounts[idx];
        if (result.status === "fulfilled") {
            for (const repo of result.value.repos) {
                const key = (repo.htmlUrl || `${account.username}/${repo.name}`).toLowerCase();
                if (!seenUrls.has(key)) {
                    seenUrls.add(key);
                    repositories.push(repo);
                }
            }
        } else {
            const err = result.reason;
            if (err?.code === "GITHUB_TOKEN_INVALID") {
                invalidAccountIds.push(account.githubId);
            }
            accountErrors.push({
                githubId: account.githubId,
                username: account.username,
                message: err?.message || "Failed to fetch repositories"
            });
        }
    });

    repositories.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    return {
        repositories,
        invalidAccountIds,
        accountErrors
    };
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
        const mode = req.query.mode === "link" ? "copy_link" : "redirect";

        let ownerDoc;
        if (req.student?.studentId) {
            ownerDoc = await Student.findByIdAndUpdate(
                req.student.studentId,
                {
                    githubOAuthStateHash: stateHash,
                    githubOAuthStateExpiresAt: expiresAt,
                    githubOAuthMode: mode
                },
                { returnDocument: "after" }
            );
        } else if (req.user?.role === "admin") {
            const adminKey = req.user.username || "admin";
            ownerDoc = await AdminGitHub.findOneAndUpdate(
                { adminKey },
                {
                    $set: {
                        adminKey,
                        githubOAuthStateHash: stateHash,
                        githubOAuthStateExpiresAt: expiresAt,
                        githubOAuthMode: mode
                    }
                },
                { upsert: true, returnDocument: "after" }
            );
        }

        if (!ownerDoc) {
            return res.status(404).json({
                success: false,
                message: "Account not found"
            });
        }

        const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
        authorizeUrl.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID);
        authorizeUrl.searchParams.set("redirect_uri", process.env.GITHUB_CALLBACK_URL);
        // Request public profile and public_repo scope (for forking public experiment repos only; never private repos).
        authorizeUrl.searchParams.set("scope", "read:user public_repo");
        authorizeUrl.searchParams.set("state", state);

        return res.status(200).json({
            success: true,
            authorizationUrl: authorizeUrl.toString(),
            expiresAt: expiresAt.toISOString(),
            mode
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
    let isCopyLink = false;

    try {
        if (typeof state === "string" && STATE_HEX_PATTERN.test(state.trim()) && oauthError) {
            const stateHash = hashOAuthState(state.trim());
            const existingForError = await Student.findOneAndUpdate(
                { githubOAuthStateHash: stateHash },
                {
                    $unset: {
                        githubOAuthStateHash: 1,
                        githubOAuthStateExpiresAt: 1,
                        githubOAuthMode: 1
                    }
                },
                { returnDocument: "before" }
            ).select("+githubOAuthMode");
            isCopyLink = existingForError?.githubOAuthMode === "copy_link";
            const reason = oauthError === "access_denied" ? "access_denied" : "oauth_failed";
            return finishCallback(res, isCopyLink, {
                ok: false,
                title: "Connection Cancelled",
                message:
                    reason === "access_denied"
                        ? "GitHub authorization was cancelled before linking the account."
                        : "GitHub authorization could not be completed.",
                redirectParams: { github: "error", reason }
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
        let isAdminCallback = false;
        const preDoc = await Student.findOne({
            githubOAuthStateHash: stateHash,
            githubOAuthStateExpiresAt: { $gt: new Date() }
        }).select("+githubOAuthMode");
        isCopyLink = preDoc?.githubOAuthMode === "copy_link";

        let student = await Student.findOneAndUpdate(
            {
                githubOAuthStateHash: stateHash,
                githubOAuthStateExpiresAt: { $gt: new Date() }
            },
            {
                $unset: {
                    githubOAuthStateHash: 1,
                    githubOAuthStateExpiresAt: 1,
                    githubOAuthMode: 1
                }
            },
            { returnDocument: "after" }
        ).select("+githubAccessToken +githubAccounts.accessToken");

        if (!student) {
            const preAdmin = await AdminGitHub.findOne({
                githubOAuthStateHash: stateHash,
                githubOAuthStateExpiresAt: { $gt: new Date() }
            }).select("+githubOAuthMode");
            if (preAdmin) {
                isAdminCallback = true;
                isCopyLink = preAdmin.githubOAuthMode === "copy_link";
                student = await AdminGitHub.findOneAndUpdate(
                    {
                        githubOAuthStateHash: stateHash,
                        githubOAuthStateExpiresAt: { $gt: new Date() }
                    },
                    {
                        $unset: {
                            githubOAuthStateHash: 1,
                            githubOAuthStateExpiresAt: 1,
                            githubOAuthMode: 1
                        }
                    },
                    { returnDocument: "after" }
                ).select("+githubAccessToken +githubAccounts.accessToken");
            }
        }

        if (!student) {
            return finishCallback(res, isCopyLink, {
                ok: false,
                title: "Link Expired or Invalid",
                message: "This GitHub connect link has expired or was already used.",
                redirectParams: { github: "error", reason: "invalid_state" }
            });
        }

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
            return finishCallback(res, isCopyLink, {
                ok: false,
                title: "Authorization Failed",
                message: "Unable to complete GitHub token exchange. Please try again.",
                redirectParams: { github: "error", reason: "token_exchange_failed" }
            });
        }

        const userResponse = await axios.get("https://api.github.com/user", {
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: `Bearer ${accessToken}`,
                "X-GitHub-Api-Version": "2022-11-28"
            }
        });

        const githubUser = userResponse.data;

        if (!githubUser?.id || !githubUser?.login) {
            return finishCallback(res, isCopyLink, {
                ok: false,
                title: "Profile Unavailable",
                message: "Connected to GitHub, but failed to read your profile details.",
                redirectParams: { github: "error", reason: "profile_fetch_failed" }
            });
        }

        const githubIdStr = String(githubUser.id);

        // Prevent linking the same GitHub account to a different student.
        const existingLinkedStudent = await Student.findOne({
            _id: { $ne: student._id },
            $or: [
                { githubId: githubIdStr },
                { "githubAccounts.githubId": githubIdStr }
            ]
        });

        if (existingLinkedStudent) {
            return finishCallback(res, isCopyLink, {
                ok: false,
                title: "Account Already Linked",
                message: `@${githubUser.login} is already linked to another RecordX student account.`,
                redirectParams: { github: "error", reason: "already_linked" }
            });
        }

        const accounts = getNormalizedAccounts(student);
        const existingIdx = accounts.findIndex((acc) => acc.githubId === githubIdStr);
        const encryptedToken = encryptToken(accessToken);
        const now = new Date();

        let previousUsernameForCache = null;

        const isTemporaryFriendLink = Boolean(isCopyLink && !isAdminCallback);
        const tempExpiresAt = isTemporaryFriendLink
            ? new Date(now.getTime() + TEMP_FRIEND_ACCOUNT_TTL_MS)
            : null;

        if (existingIdx >= 0) {
            previousUsernameForCache = accounts[existingIdx].username;
            accounts[existingIdx] = {
                ...accounts[existingIdx],
                username: githubUser.login,
                avatarUrl: githubUser.avatar_url || accounts[existingIdx].avatarUrl || "",
                connectedAt: now,
                isTemporary: isTemporaryFriendLink ? true : Boolean(accounts[existingIdx].isTemporary),
                expiresAt: isTemporaryFriendLink ? tempExpiresAt : accounts[existingIdx].expiresAt,
                accessToken: encryptedToken
            };
        } else {
            if (accounts.length >= MAX_GITHUB_ACCOUNTS) {
                return finishCallback(res, isCopyLink, {
                    ok: false,
                    title: "Account Limit Reached",
                    message: `You can connect up to ${MAX_GITHUB_ACCOUNTS} GitHub accounts per RecordX profile.`,
                    redirectParams: { github: "error", reason: "account_limit_reached" }
                });
            }

            accounts.push({
                githubId: githubIdStr,
                username: githubUser.login,
                avatarUrl: githubUser.avatar_url || "",
                connectedAt: now,
                isPrimary: accounts.length === 0,
                isTemporary: isTemporaryFriendLink,
                expiresAt: tempExpiresAt,
                accessToken: encryptedToken
            });
        }

        syncLegacyFieldsFromAccounts(student, accounts);
        await student.save();

        if (previousUsernameForCache) {
            clearUserRepositoryCache(previousUsernameForCache);
        }
        clearUserRepositoryCache(githubUser.login);

        if (isAdminCallback) {
            return redirectToAdminPortal(res, {
                github: "connected",
                account: githubUsername
            });
        }
        return finishCallback(res, isCopyLink, {
            ok: true,
            title: "GitHub Account Connected",
            message: `@${githubUser.login} has been linked to your RecordX account (${student.registerNumber}). Only public repositories will be accessed.`,
            redirectParams: { github: "connected", account: githubUser.login }
        });
    } catch (error) {
        if (error.code === 11000) {
            return finishCallback(res, isCopyLink, {
                ok: false,
                title: "Account Already Linked",
                message: "This GitHub account is already linked to another RecordX student account.",
                redirectParams: { github: "error", reason: "already_linked" }
            });
        }

        console.error("GitHub OAuth callback error:", error.message);
        return finishCallback(res, isCopyLink, {
            ok: false,
            title: "Connection Error",
            message: "Something went wrong while connecting this GitHub account.",
            redirectParams: { github: "error", reason: "callback_failed" }
        });
    }
};

const getGitHubStatus = async (req, res) => {
    try {
        const student = await findGitHubOwnerDoc(req);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Account not found"
            });
        }

        const accounts = await pruneExpiredTemporaryAccounts(student);
        const primary = accounts.find((acc) => acc.isPrimary) || accounts[0] || null;

        return res.status(200).json({
            success: true,
            github: {
                connected: accounts.length > 0,
                username: primary ? primary.username : student.githubUsername || "",
                connectedAt: primary ? primary.connectedAt : null,
                accounts: serializeAccounts(accounts),
                maxAccounts: MAX_GITHUB_ACCOUNTS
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
        const student = await findGitHubOwnerDoc(
            req,
            "+githubAccessToken +githubAccounts.accessToken"
        );

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Account not found"
            });
        }

        const accounts = await pruneExpiredTemporaryAccounts(student);
        if (accounts.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Connect a GitHub account first to fetch repositories."
            });
        }

        const forceRefresh = req.query.forceRefresh === "true";
        const filterGithubId = typeof req.query.githubId === "string" && req.query.githubId.trim()
            ? req.query.githubId.trim()
            : null;

        const {
            repositories,
            invalidAccountIds,
            accountErrors
        } = await fetchCombinedRepositoriesForStudent(student, {
            forceRefresh,
            filterGithubId
        });

        // Clean up any accounts whose OAuth token was revoked on GitHub.
        if (invalidAccountIds.length > 0) {
            const remaining = accounts.filter(
                (acc) => !invalidAccountIds.includes(acc.githubId)
            );
            syncLegacyFieldsFromAccounts(student, remaining);
            await student.save();
        }

        if (repositories.length === 0 && accountErrors.length > 0) {
            const status = invalidAccountIds.length > 0 ? 401 : 500;
            return res.status(status).json({
                success: false,
                message: accountErrors[0].message,
                accountErrors
            });
        }

        const primary = accounts.find((acc) => acc.isPrimary) || accounts[0];

        return res.status(200).json({
            success: true,
            username: primary.username,
            repositories,
            accountErrors
        });
    } catch (error) {
        console.error("Fetch student repositories error:", error.message);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch public repositories"
        });
    }
};

const setPrimaryGitHubAccount = async (req, res) => {
    try {
        const targetId = String(req.params.githubId || "").trim();
        const student = await findGitHubOwnerDoc(
            req,
            "+githubAccessToken +githubAccounts.accessToken"
        );

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Account not found"
            });
        }

        const accounts = getNormalizedAccounts(student);
        const found = accounts.find((acc) => acc.githubId === targetId);
        if (!found) {
            return res.status(404).json({
                success: false,
                message: "Connected GitHub account not found"
            });
        }

        const updated = accounts.map((acc) => ({
            ...acc,
            isPrimary: acc.githubId === targetId
        }));

        syncLegacyFieldsFromAccounts(student, updated);
        await student.save();

        return res.status(200).json({
            success: true,
            message: `Primary GitHub account set to @${found.username}`,
            github: {
                connected: true,
                username: found.username,
                connectedAt: found.connectedAt || null,
                accounts: serializeAccounts(updated),
                maxAccounts: MAX_GITHUB_ACCOUNTS
            }
        });
    } catch (error) {
        console.error("Set primary GitHub account error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update primary GitHub account"
        });
    }
};

const removeGitHubAccount = async (req, res) => {
    try {
        const targetId = String(req.params.githubId || "").trim();
        const student = await findGitHubOwnerDoc(
            req,
            "+githubAccessToken +githubAccounts.accessToken"
        );

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Account not found"
            });
        }

        const accounts = getNormalizedAccounts(student);
        const removed = accounts.find((acc) => acc.githubId === targetId);
        if (!removed) {
            return res.status(404).json({
                success: false,
                message: "Connected GitHub account not found"
            });
        }

        const remaining = accounts.filter((acc) => acc.githubId !== targetId);
        if (remaining.length > 0 && !remaining.some((acc) => acc.isPrimary)) {
            remaining[0].isPrimary = true;
        }

        syncLegacyFieldsFromAccounts(student, remaining);
        await student.save();

        clearUserRepositoryCache(removed.username);

        const primary = remaining.find((acc) => acc.isPrimary) || remaining[0] || null;

        return res.status(200).json({
            success: true,
            message: `Disconnected @${removed.username}`,
            github: {
                connected: remaining.length > 0,
                username: primary ? primary.username : student.githubUsername || "",
                connectedAt: primary ? primary.connectedAt : null,
                accounts: serializeAccounts(remaining),
                maxAccounts: MAX_GITHUB_ACCOUNTS
            }
        });
    } catch (error) {
        console.error("Remove GitHub account error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to disconnect GitHub account"
        });
    }
};

const disconnectGitHub = async (req, res) => {
    try {
        const ownerDoc = await findGitHubOwnerDoc(
            req,
            "+githubAccessToken +githubAccounts.accessToken"
        );

        if (!ownerDoc) {
            return res.status(404).json({
                success: false,
                message: "Account not found"
            });
        }

        const accounts = getNormalizedAccounts(ownerDoc);
        const usernamesToClear = [
            ownerDoc.githubUsername,
            ...accounts.map((acc) => acc.username)
        ].filter(Boolean);

        ownerDoc.githubConnected = false;
        ownerDoc.githubConnectedAt = null;
        ownerDoc.githubUsername = "";
        ownerDoc.githubAccounts = [];
        ownerDoc.githubId = undefined;
        ownerDoc.githubAccessToken = undefined;
        ownerDoc.githubOAuthStateHash = undefined;
        ownerDoc.githubOAuthStateExpiresAt = undefined;
        await ownerDoc.save();

        usernamesToClear.forEach(clearUserRepositoryCache);

        return res.status(200).json({
            success: true,
            message: "All GitHub accounts disconnected successfully"
        });
    } catch (error) {
        console.error("GitHub disconnect error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to disconnect GitHub accounts"
        });
    }
};

const getGitHubRepositoryFiles = async (req, res) => {
    try {
        const owner = String(req.params.owner || "").trim();
        const repo = String(req.params.repo || "").trim();
        const branch = String(req.query.branch || "main").trim() || "main";
        const forceRefresh = req.query.forceRefresh === "true";

        if (!owner || !repo) {
            return res.status(400).json({
                success: false,
                message: "Repository owner and name are required"
            });
        }

        let accessToken = null;
        if (req.student?.studentId || req.user?.role === "admin") {
            const studentDoc = await findGitHubOwnerDoc(
                req,
                "+githubAccessToken +githubAccounts.accessToken"
            );
            const accounts = studentDoc ? getNormalizedAccounts(studentDoc) : [];
            const matchingAccount = accounts.find(
                (acc) => (acc.username || "").toLowerCase() === owner.toLowerCase()
            );
            if (matchingAccount?.accessToken) {
                accessToken = decryptToken(matchingAccount.accessToken);
            }
        }

        const files = await getRepositoryMarkdownFiles(owner, repo, {
            defaultBranch: branch,
            forceRefresh,
            accessToken
        });

        return res.status(200).json({
            success: true,
            owner,
            repo,
            branch,
            files
        });
    } catch (error) {
        console.error("GitHub repository files fetch error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to fetch repository markdown files"
        });
    }
};

const parseSourceRepoFromGithubUrl = (rawUrl) => {
    try {
        const parsed = new URL(String(rawUrl || "").trim());
        if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") {
            return null;
        }
        const parts = parsed.pathname.split("/").filter(Boolean);
        if (parts.length < 2) return null;
        const owner = parts[0];
        const repo = parts[1].replace(/\.git$/i, "");
        const isFile =
            parts.length >= 4 &&
            (parts[2] === "blob" || parts[2] === "tree") &&
            Boolean(parts[3]);
        const branch = isFile ? parts[3] : "main";
        const filePath = isFile
            ? parts
                  .slice(4)
                  .map((seg) => {
                      try {
                          return decodeURIComponent(seg);
                      } catch {
                          return seg;
                      }
                  })
                  .join("/")
            : "";
        return { owner, repo, isFile, branch, filePath };
    } catch {
        return null;
    }
};

const forkGitHubRepositories = async (req, res) => {
    try {
        const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
        const accountGithubId = req.body?.accountGithubId
            ? String(req.body.accountGithubId).trim()
            : "";

        if (rawItems.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one experiment is required to fork"
            });
        }

        const studentDoc = await findGitHubOwnerDoc(
            req,
            "+githubAccessToken +githubAccounts.accessToken"
        );
        if (!studentDoc) {
            return res.status(404).json({
                success: false,
                message: "Account not found"
            });
        }

        const accounts = await pruneExpiredTemporaryAccounts(studentDoc);
        if (accounts.length === 0) {
            return res.status(400).json({
                success: false,
                code: "GITHUB_NOT_CONNECTED",
                message: "Please connect your GitHub account before forking repositories."
            });
        }

        const targetAccount =
            (accountGithubId && accounts.find((acc) => acc.githubId === accountGithubId)) ||
            accounts.find((acc) => acc.isPrimary) ||
            accounts[0];

        const accessToken = decryptToken(targetAccount.accessToken);
        if (!accessToken) {
            return res.status(401).json({
                success: false,
                code: "GITHUB_TOKEN_INVALID",
                message: "Your GitHub connection has expired. Please reconnect GitHub."
            });
        }

        // Deduplicate forks by source owner/repo so multi-.md repos are only forked once.
        const forkedRepoCache = new Map();
        const results = [];

        for (const item of rawItems.slice(0, 40)) {
            const parsed = parseSourceRepoFromGithubUrl(item?.templateGithubUrl);
            if (!parsed) {
                results.push({
                    experimentNumber: item?.experimentNumber,
                    status: "error",
                    error: "Missing or invalid source GitHub URL"
                });
                continue;
            }

            const cacheKey = `${parsed.owner.toLowerCase()}/${parsed.repo.toLowerCase()}`;
            let forkedRepo = forkedRepoCache.get(cacheKey);
            let forkError = null;

            if (forkedRepo === undefined) {
                try {
                    forkedRepo = await forkRepository(parsed.owner, parsed.repo, {
                        accessToken
                    });
                    forkedRepoCache.set(cacheKey, forkedRepo);
                } catch (err) {
                    forkError = err;
                    forkedRepoCache.set(cacheKey, null);
                }
            }

            if (forkError || !forkedRepo) {
                results.push({
                    experimentNumber: item?.experimentNumber,
                    sourceRepo: `${parsed.owner}/${parsed.repo}`,
                    status: "error",
                    code: forkError?.code || "FORK_FAILED",
                    error: forkError?.message || `Unable to fork ${parsed.owner}/${parsed.repo}`
                });
                continue;
            }

            const useFile = typeof item?.isFile === "boolean" ? item.isFile : parsed.isFile;
            const filePath = String(item?.filePath || parsed.filePath || "").trim();
            let finalUrl = forkedRepo.htmlUrl;

            if (useFile && filePath && forkedRepo.htmlUrl) {
                const encodedPath = filePath
                    .split("/")
                    .filter(Boolean)
                    .map((seg) => encodeURIComponent(seg))
                    .join("/");
                const branch = forkedRepo.defaultBranch || parsed.branch || "main";
                finalUrl = `${forkedRepo.htmlUrl}/blob/${encodeURIComponent(branch)}/${encodedPath}`;
            }

            results.push({
                experimentNumber: item?.experimentNumber,
                sourceRepo: `${parsed.owner}/${parsed.repo}`,
                forkedRepoName: forkedRepo.name,
                forkedUrl: finalUrl,
                isFile: useFile,
                filePath: useFile ? filePath : "",
                status: "forked"
            });
        }

        const forkedCount = results.filter((r) => r.status === "forked").length;
        if (forkedCount > 0) {
            clearUserRepositoryCache(targetAccount.username);
        }

        return res.status(200).json({
            success: true,
            accountUsername: targetAccount.username,
            forkedCount,
            failedCount: results.length - forkedCount,
            results
        });
    } catch (error) {
        console.error("GitHub fork error:", error.message);
        return res.status(500).json({
            success: false,
            message: error.message || "Unable to fork repositories"
        });
    }
};

module.exports = {
    connectGitHub,
    githubCallback,
    getGitHubStatus,
    getGitHubRepositories,
    getGitHubRepositoryFiles,
    forkGitHubRepositories,
    setPrimaryGitHubAccount,
    removeGitHubAccount,
    disconnectGitHub,
    getNormalizedAccounts,
    syncLegacyFieldsFromAccounts,
    fetchCombinedRepositoriesForStudent
};
