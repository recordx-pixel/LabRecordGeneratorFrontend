const normalizeText = (value) =>
    String(value || "")
        .toLowerCase()
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

const scoreRepositoryForKeywords = (repo, keywords) => {
    if (!Array.isArray(keywords) || keywords.length === 0) {
        return { score: 0, matchedKeywords: [] };
    }

    const repoNameRaw = String(repo.name || "").toLowerCase();
    const repoNameNorm = normalizeText(repo.name);
    const repoDescRaw = String(repo.description || "").toLowerCase();
    const repoDescNorm = normalizeText(repo.description);

    let score = 0;
    const matchedKeywords = [];

    for (const rawKw of keywords) {
        const kwRaw = String(rawKw || "").trim().toLowerCase();
        const kwNorm = normalizeText(kwRaw);
        if (!kwRaw) continue;

        if (repoNameRaw === kwRaw || repoNameNorm === kwNorm) {
            score += 20;
            matchedKeywords.push(kwRaw);
        } else if (
            repoNameRaw.includes(kwRaw) ||
            (kwNorm && repoNameNorm.includes(kwNorm))
        ) {
            score += 10;
            matchedKeywords.push(kwRaw);
        } else if (
            repoDescRaw.includes(kwRaw) ||
            (kwNorm && repoDescNorm.includes(kwNorm))
        ) {
            score += 4;
            matchedKeywords.push(kwRaw);
        }
    }

    return { score, matchedKeywords };
};

const matchExperimentsWithRepositories = (experiments, repositories) => {
    const usedRepoUrls = new Set();

    return experiments.map((experiment) => {
        const expectedName = String(experiment.repositoryName || "").trim().toLowerCase();

        // 1. Exact repository name match (case-insensitive)
        let matchedRepository = repositories.find(
            (repo) => String(repo.name || "").trim().toLowerCase() === expectedName
        );
        let matchedBy = matchedRepository ? "repositoryName" : null;
        let matchedKeywords = [];

        // 2. Fallback to multiple keyword search on repo name & description
        if (!matchedRepository && Array.isArray(experiment.keywords) && experiment.keywords.length > 0) {
            let bestRepo = null;
            let bestScore = 0;
            let bestKeywords = [];

            for (const repo of repositories) {
                const { score, matchedKeywords: kws } = scoreRepositoryForKeywords(
                    repo,
                    experiment.keywords
                );
                if (score <= 0) continue;

                // Small tie-breaker bonus for repos not already matched to another experiment
                const repoKey = String(repo.htmlUrl || repo.name || "").toLowerCase();
                const adjustedScore = score + (usedRepoUrls.has(repoKey) ? 0 : 1);

                if (adjustedScore > bestScore) {
                    bestScore = adjustedScore;
                    bestRepo = repo;
                    bestKeywords = kws;
                }
            }

            if (bestRepo) {
                matchedRepository = bestRepo;
                matchedBy = "keyword";
                matchedKeywords = bestKeywords;
            }
        }

        if (matchedRepository) {
            const key = String(matchedRepository.htmlUrl || matchedRepository.name || "").toLowerCase();
            if (key) usedRepoUrls.add(key);
        }

        return {
            experimentNumber: experiment.experimentNumber,
            experimentTitle: experiment.experimentTitle,
            repositoryName: experiment.repositoryName,
            keywords: Array.isArray(experiment.keywords) ? experiment.keywords : [],
            githubUrl: matchedRepository ? matchedRepository.htmlUrl : null,
            matched: Boolean(matchedRepository),
            matchedBy,
            matchedKeywords
        };
    });
};

module.exports = {
    matchExperimentsWithRepositories
};
