const axios = require("axios");
const crypto = require("crypto");

const CACHE_TTL = 10 * 60 * 1000; // 10 minutes
const README_CACHE_TTL = 15 * 60 * 1000; // 15 minutes
const MD_CACHE_TTL = 15 * 60 * 1000; // 15 minutes
const MAX_README_CHARS = 12000;
const repositoryCache = new Map();
const readmeCache = new Map();
const repoMarkdownCache = new Map();

const getEncryptionKey = () => {
    const secret = process.env.GITHUB_TOKEN_ENCRYPTION_KEY || process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("Token encryption secret is not configured");
    }
    return crypto.createHash("sha256").update(secret).digest();
};

const encryptToken = (plainToken) => {
    if (!plainToken) return undefined;
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([
        cipher.update(plainToken, "utf8"),
        cipher.final()
    ]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
};

const decryptToken = (storedToken) => {
    if (!storedToken) return null;
    const parts = storedToken.split(":");
    if (parts.length !== 3) return null;

    try {
        const key = getEncryptionKey();
        const iv = Buffer.from(parts[0], "hex");
        const authTag = Buffer.from(parts[1], "hex");
        const encrypted = Buffer.from(parts[2], "hex");
        const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAuthTag(authTag);
        const decrypted = Buffer.concat([
            decipher.update(encrypted),
            decipher.final()
        ]);
        return decrypted.toString("utf8");
    } catch {
        return null;
    }
};

const clearUserRepositoryCache = (githubUsername) => {
    if (!githubUsername) return;
    const username = githubUsername.trim().toLowerCase();
    repositoryCache.delete(`${username}:oauth`);
    repositoryCache.delete(`${username}:public`);
    for (const key of readmeCache.keys()) {
        if (key.startsWith(`${username}/`)) {
            readmeCache.delete(key);
        }
    }
    for (const key of repoMarkdownCache.keys()) {
        if (key.startsWith(`${username}/`)) {
            repoMarkdownCache.delete(key);
        }
    }
};

const getUserRepositories = async (
    githubUsername,
    { forceRefresh = false, accessToken = null } = {}
) => {
    const username = (githubUsername || "").trim().toLowerCase();

    if (!username) {
        throw new Error("GitHub username is required");
    }

    const useOAuth = Boolean(accessToken);
    const cacheKey = `${username}:${useOAuth ? "oauth" : "public"}`;
    const cachedEntry = repositoryCache.get(cacheKey);

    // Return cached repositories if they have not expired.
    if (
        !forceRefresh &&
        cachedEntry &&
        Date.now() < cachedEntry.expiresAt
    ) {
        console.log(`Repository cache HIT: ${cacheKey}`);
        return cachedEntry.repositories;
    }

    console.log(`Repository cache MISS: ${cacheKey}`);

    try {
        const repositories = [];
        let page = 1;
        const perPage = 100;

        const endpoint = useOAuth
            ? "https://api.github.com/user/repos"
            : `https://api.github.com/users/${encodeURIComponent(username)}/repos`;

        const headers = {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        };

        if (useOAuth) {
            headers.Authorization = `Bearer ${accessToken}`;
        }

        while (true) {
            const params = useOAuth
                ? {
                      per_page: perPage,
                      page,
                      visibility: "public",
                      affiliation: "owner",
                      sort: "full_name"
                  }
                : {
                      per_page: perPage,
                      page,
                      type: "owner",
                      sort: "full_name"
                  };

            const response = await axios.get(endpoint, {
                params,
                headers
            });

            const pageRepositories = Array.isArray(response.data) ? response.data : [];

            // Defense-in-depth: strictly include ONLY public repositories.
            const publicRepos = pageRepositories.filter((repo) => repo && repo.private === false);

            repositories.push(
                ...publicRepos.map((repo) => ({
                    name: repo.name,
                    fullName: repo.full_name,
                    htmlUrl: repo.html_url,
                    description: repo.description || "",
                    language: repo.language || null,
                    updatedAt: repo.updated_at || null,
                    defaultBranch: repo.default_branch || "main"
                }))
            );

            if (pageRepositories.length < perPage) {
                break;
            }

            page++;
        }

        // Cache only after every page has been fetched successfully.
        repositoryCache.set(cacheKey, {
            repositories,
            expiresAt: Date.now() + CACHE_TTL
        });

        console.log(
            `Cached ${repositories.length} public repositories for ${cacheKey}`
        );

        return repositories;
    } catch (error) {
        if (error.response?.status === 401 && useOAuth) {
            const authError = new Error(
                "Your GitHub connection has expired or been revoked. Please reconnect GitHub."
            );
            authError.code = "GITHUB_TOKEN_INVALID";
            authError.statusCode = 401;
            throw authError;
        }

        if (error.response?.status === 404) {
            throw new Error("GitHub user not found");
        }

        if (
            error.response?.status === 403 ||
            error.response?.status === 429
        ) {
            throw new Error(
                "GitHub API rate limit reached. Please try again later."
            );
        }

        console.error(
            "GitHub repository fetch failed:",
            error.message
        );

        throw new Error("Failed to fetch GitHub repositories");
    }
};

const getRepositoryReadme = async (
    owner,
    repoName,
    { forceRefresh = false, accessToken = null } = {}
) => {
    const cleanOwner = String(owner || "").trim();
    const cleanRepo = String(repoName || "").trim();
    if (!cleanOwner || !cleanRepo) return "";

    const cacheKey = `${cleanOwner.toLowerCase()}/${cleanRepo.toLowerCase()}`;
    const cached = readmeCache.get(cacheKey);

    if (!forceRefresh && cached && Date.now() < cached.expiresAt) {
        return cached.content;
    }

    const headers = {
        Accept: "application/vnd.github.raw+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "RecordX-App"
    };

    if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
    }

    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/readme`;
    console.log(`[README-FETCH] GET ${apiUrl} hasToken=${Boolean(accessToken)} forceRefresh=${forceRefresh}`);

    try {
        const response = await axios.get(apiUrl, {
            headers,
            timeout: 8000,
            responseType: "text",
            transformResponse: [(data) => data]
        });

        const raw =
            typeof response.data === "string"
                ? response.data
                : String(response.data || "");
        const content = raw.slice(0, MAX_README_CHARS);
        const remaining = response.headers?.["x-ratelimit-remaining"];
        console.log(`[README-FETCH] API OK status=${response.status} chars=${content.length} rateRemaining=${remaining ?? "n/a"}`);

        readmeCache.set(cacheKey, {
            content,
            expiresAt: Date.now() + README_CACHE_TTL
        });

        return content;
    } catch (error) {
        const status = error.response?.status;
        const remaining = error.response?.headers?.["x-ratelimit-remaining"];
        const bodyMsg =
            typeof error.response?.data === "string"
                ? error.response.data.slice(0, 160)
                : error.response?.data?.message || error.message;
        console.warn(
            `[README-FETCH] API FAIL status=${status ?? "ERR"} rateRemaining=${remaining ?? "n/a"} cacheKey=${cacheKey} msg="${bodyMsg}"`
        );

        if (status === 404) {
            readmeCache.set(cacheKey, {
                content: "",
                expiresAt: Date.now() + README_CACHE_TTL
            });
            return "";
        }

        // Fallback via GitHub's raw CDN (anonymous — bypasses expired tokens and api.github.com 60 req/hr limit).
        // `HEAD` automatically resolves the repository's default branch even when it isn't `main` or `master`.
        const candidates = [
            ["HEAD", "README.md"],
            ["HEAD", "readme.md"],
            ["HEAD", "Readme.md"],
            ["HEAD", "README.MD"],
            ["HEAD", "README"],
            ["HEAD", "README.txt"],
            ["main", "README.md"],
            ["master", "README.md"],
            ["main", "readme.md"],
            ["master", "readme.md"],
            ["main", "Readme.md"],
            ["master", "Readme.md"]
        ];
        for (const [branch, fileName] of candidates) {
            const rawContent = await getRawMarkdownFile(cleanOwner, cleanRepo, branch, fileName, {
                accessToken: null
            });
            if (rawContent && rawContent.trim()) {
                const content = rawContent.slice(0, MAX_README_CHARS);
                console.log(`[README-FETCH] RAW FALLBACK HIT ${cacheKey}@${branch}/${fileName} chars=${content.length}`);
                readmeCache.set(cacheKey, {
                    content,
                    expiresAt: Date.now() + README_CACHE_TTL
                });
                return content;
            }
        }

        console.warn(`[README-FETCH] ALL FALLBACKS FAILED for ${cacheKey}`);
        return "";
    }
};

const getRepositoryMarkdownFiles = async (
    owner,
    repoName,
    { defaultBranch = "main", forceRefresh = false, accessToken = null } = {}
) => {
    const cleanOwner = String(owner || "").trim();
    const cleanRepo = String(repoName || "").trim();
    const branch = String(defaultBranch || "main").trim() || "main";
    if (!cleanOwner || !cleanRepo) return [];

    const cacheKey = `${cleanOwner.toLowerCase()}/${cleanRepo.toLowerCase()}@${branch}`;
    const cached = repoMarkdownCache.get(cacheKey);

    if (!forceRefresh && cached && Date.now() < cached.expiresAt) {
        return cached.files;
    }

    const headers = {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "RecordX-App"
    };

    if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
    }

    try {
        const response = await axios.get(
            `https://api.github.com/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/git/trees/${encodeURIComponent(branch)}`,
            {
                params: { recursive: 1 },
                headers,
                timeout: 7000
            }
        );

        const tree = Array.isArray(response.data?.tree) ? response.data.tree : [];
        const files = tree
            .filter(
                (item) =>
                    item &&
                    item.type === "blob" &&
                    typeof item.path === "string" &&
                    /\.md$/i.test(item.path)
            )
            .map((item) => {
                const encodedPath = item.path
                    .split("/")
                    .map((segment) => encodeURIComponent(segment))
                    .join("/");
                return {
                    path: item.path,
                    fileName: item.path.split("/").pop(),
                    htmlUrl: `https://github.com/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/blob/${encodeURIComponent(branch)}/${encodedPath}`
                };
            });

        repoMarkdownCache.set(cacheKey, {
            files,
            expiresAt: Date.now() + MD_CACHE_TTL
        });

        return files;
    } catch (error) {
        const status = error.response?.status;
        if (status === 404 || status === 409) {
            repoMarkdownCache.set(cacheKey, {
                files: [],
                expiresAt: Date.now() + MD_CACHE_TTL
            });
            return [];
        }

        if (status === 403 || status === 429) {
            console.warn(`GitHub tree rate limit for ${cacheKey}`);
            return [];
        }

        console.warn(`GitHub markdown tree fetch failed for ${cacheKey}: ${error.message}`);
        return [];
    }
};

const getRawMarkdownFile = async (
    owner,
    repoName,
    branch,
    filePath,
    { accessToken = null } = {}
) => {
    const cleanOwner = String(owner || "").trim();
    const cleanRepo = String(repoName || "").trim();
    const cleanBranch = String(branch || "main").trim() || "main";
    const cleanPath = String(filePath || "").replace(/^\/+/, "").trim();
    if (!cleanOwner || !cleanRepo || !cleanPath) return "";

    const encodedPath = cleanPath
        .split("/")
        .filter(Boolean)
        .map((segment) => encodeURIComponent(segment))
        .join("/");

    const headers = {
        "User-Agent": "RecordX-App"
    };
    if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
    }

    const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/${encodeURIComponent(cleanBranch)}/${encodedPath}`;
    console.log(`[README-FETCH] RAW GET ${rawUrl} hasToken=${Boolean(accessToken)}`);

    try {
        const response = await axios.get(rawUrl, {
            headers,
            timeout: 8000,
            responseType: "text",
            transformResponse: [(data) => data]
        });

        const raw =
            typeof response.data === "string"
                ? response.data
                : String(response.data || "");
        console.log(`[README-FETCH] RAW OK status=${response.status} chars=${raw.length} path=${cleanPath}`);
        return raw.slice(0, MAX_README_CHARS);
    } catch (error) {
        const status = error.response?.status;
        console.warn(`[README-FETCH] RAW FAIL status=${status ?? "ERR"} url=${rawUrl} msg="${error.message}"`);

        // If an auth token caused 401/403 on a public file, retry once anonymously.
        if (accessToken && (status === 400 || status === 401 || status === 403)) {
            console.log(`[README-FETCH] RAW RETRY anonymous ${rawUrl}`);
            try {
                const retry = await axios.get(rawUrl, {
                    headers: { "User-Agent": "RecordX-App" },
                    timeout: 8000,
                    responseType: "text",
                    transformResponse: [(data) => data]
                });
                const raw =
                    typeof retry.data === "string"
                        ? retry.data
                        : String(retry.data || "");
                console.log(`[README-FETCH] RAW RETRY OK status=${retry.status} chars=${raw.length}`);
                return raw.slice(0, MAX_README_CHARS);
            } catch (retryErr) {
                console.warn(`[README-FETCH] RAW RETRY FAIL status=${retryErr.response?.status ?? "ERR"} msg="${retryErr.message}"`);
            }
        }
        return "";
    }
};

const forkRepository = async (owner, repoName, { accessToken } = {}) => {
    const cleanOwner = String(owner || "").trim();
    const cleanRepo = String(repoName || "").trim();

    if (!cleanOwner || !cleanRepo) {
        const err = new Error("Source repository owner and name are required");
        err.statusCode = 400;
        throw err;
    }

    if (!accessToken) {
        const err = new Error("Connect your GitHub account to fork repositories");
        err.code = "GITHUB_NOT_CONNECTED";
        err.statusCode = 401;
        throw err;
    }

    try {
        const response = await axios.post(
            `https://api.github.com/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/forks`,
            {},
            {
                headers: {
                    Accept: "application/vnd.github+json",
                    Authorization: `Bearer ${accessToken}`,
                    "X-GitHub-Api-Version": "2022-11-28",
                    "User-Agent": "RecordX-App"
                },
                timeout: 12000
            }
        );

        const data = response.data || {};
        return {
            name: data.name || cleanRepo,
            fullName: data.full_name || `${cleanOwner}/${cleanRepo}`,
            htmlUrl: data.html_url || "",
            defaultBranch: data.default_branch || "main"
        };
    } catch (error) {
        const status = error.response?.status;
        const message = error.response?.data?.message || error.message;

        if (status === 401) {
            const err = new Error(
                "Your GitHub connection has expired. Please reconnect GitHub."
            );
            err.code = "GITHUB_TOKEN_INVALID";
            err.statusCode = 401;
            throw err;
        }

        if (status === 403 || status === 404) {
            const isPermission =
                status === 403 && /scope|permission|resource not accessible|forbidden/i.test(message);
            if (isPermission) {
                const err = new Error(
                    "Your GitHub connection needs permission to fork public repos. Please reconnect GitHub."
                );
                err.code = "GITHUB_SCOPE_REQUIRED";
                err.statusCode = 403;
                throw err;
            }
            const err = new Error(
                status === 404
                    ? `Source repository ${cleanOwner}/${cleanRepo} not found or is private. If recently connected, reconnect GitHub to grant public_repo fork permission.`
                    : `Unable to fork ${cleanOwner}/${cleanRepo}: ${message}`
            );
            err.statusCode = status;
            throw err;
        }

        if (status === 429) {
            const err = new Error("GitHub API rate limit reached. Please try again later.");
            err.statusCode = 429;
            throw err;
        }

        const err = new Error(`Failed to fork ${cleanOwner}/${cleanRepo}: ${message}`);
        err.statusCode = 500;
        throw err;
    }
};

module.exports = {
    getUserRepositories,
    getRepositoryReadme,
    getRawMarkdownFile,
    getRepositoryMarkdownFiles,
    forkRepository,
    clearUserRepositoryCache,
    encryptToken,
    decryptToken
};
