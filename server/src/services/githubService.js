const axios = require("axios");

const getUserRepositories = async (githubUsername) => {
    try {
        const response = await axios.get(
            `https://api.github.com/users/${githubUsername}/repos`,
            {
                params: {
                    per_page: 100
                },
                headers: {
                    Accept: "application/vnd.github+json"
                }
            }
        );

        return response.data.map((repo) => ({
            name: repo.name,
            htmlUrl: repo.html_url
        }));
    } catch (error) {
        if (error.response?.status === 404) {
            throw new Error("GitHub user not found");
        }

        throw new Error("Failed to fetch GitHub repositories");
    }
};

module.exports = {
    getUserRepositories
};