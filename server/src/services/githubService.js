
const axios = require("axios");

const CACHE_TTL = 10 * 60 * 1000; // 10 minutes
const repositoryCache = new Map();

const getUserRepositories = async (
    githubUsername,
    { forceRefresh = false } = {}
) => {
    const username = githubUsername.trim().toLowerCase();

    if (!username) {
        throw new Error("GitHub username is required");
    }

    const cachedEntry = repositoryCache.get(username);

    // Return cached repositories if they have not expired.
    if (
        !forceRefresh &&
        cachedEntry &&
        Date.now() < cachedEntry.expiresAt
    ) {
        console.log(`Repository cache HIT: ${username}`);
        return cachedEntry.repositories;
    }

    console.log(`Repository cache MISS: ${username}`);

    try {
        const repositories = [];
        let page = 1;
        const perPage = 100;

        while (true) {
            const response = await axios.get(
                `https://api.github.com/users/${encodeURIComponent(username)}/repos`,
                {
                    params: {
                        per_page: perPage,
                        page,
                        type: "owner",
                        sort: "full_name"
                    },
                    headers: {
                        Accept: "application/vnd.github+json"
                    }
                }
            );

            const pageRepositories = response.data;

            repositories.push(
                ...pageRepositories.map((repo) => ({
                    name: repo.name,
                    htmlUrl: repo.html_url
                }))
            );

            if (pageRepositories.length < perPage) {
                break;
            }

            page++;
        }

        // Cache only after every page has been fetched successfully.
        repositoryCache.set(username, {
            repositories,
            expiresAt: Date.now() + CACHE_TTL
        });

        console.log(
            `Cached ${repositories.length} repositories for ${username}`
        );

        return repositories;
    } catch (error) {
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

module.exports = {
    getUserRepositories
};
