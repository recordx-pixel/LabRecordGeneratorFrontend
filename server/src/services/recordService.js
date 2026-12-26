const {
    buildSubjectIdf,
    computeReadmeSimilarity
} = require("./readmeParser");

const README_STRONG_THRESHOLD = 28; // 0..100 score
const README_MARGIN_THRESHOLD = 22; // allowed only if clear winner over 2nd best by >= 10 pts
const README_CLEAR_MARGIN = 10;

const REPO_GENERIC_WORDS = new Set([
    "a", "an", "the", "and", "or", "of", "in", "on", "to", "for", "with", "using",
    "by", "from", "exp", "ex", "experiment", "lab", "manual", "record", "program",
    "code", "repo", "repository", "project", "assignment", "practical", "task"
]);

/**
 * Split a repository name or phrase into exact normalized words,
 * respecting hyphens, underscores, dots, spaces, and camelCase boundaries.
 */
const splitExactWords = (value) => {
    return String(value || "")
        .replace(/\.git$/i, "")
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
        .replace(/([a-zA-Z])(\d)/g, "$1 $2")
        .replace(/(\d)([a-zA-Z])/g, "$1 $2")
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
};

const toCollapsedSlug = (value) =>
    String(value || "")
        .replace(/\.git$/i, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "");

const getDistinctiveWords = (value) => {
    const seen = new Set();
    const result = [];
    for (const word of splitExactWords(value)) {
        if (word.length < 2 || REPO_GENERIC_WORDS.has(word) || /^\d+$/.test(word)) continue;
        if (!seen.has(word)) {
            seen.add(word);
            result.push(word);
        }
    }
    return result;
};

const extractExpectedFilePathFromUrl = (rawUrl) => {
    if (!rawUrl) return "";
    try {
        const parsed = new URL(String(rawUrl).trim());
        if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") {
            return "";
        }
        const parts = parsed.pathname.split("/").filter(Boolean);
        if (parts.length >= 5 && (parts[2] === "blob" || parts[2] === "tree")) {
            return parts
                .slice(4)
                .map((seg) => {
                    try {
                        return decodeURIComponent(seg);
                    } catch {
                        return seg;
                    }
                })
                .join("/");
        }
        return "";
    } catch {
        return "";
    }
};

const resolveExperimentTarget = (experiment) => {
    const inferredFilePath = extractExpectedFilePathFromUrl(experiment?.githubUrl);
    const hasExplicitIsFile = typeof experiment?.isFile === "boolean";
    const hasExplicitIsRepo = typeof experiment?.isRepo === "boolean";

    let isFile;
    if (hasExplicitIsFile) {
        isFile = experiment.isFile;
    } else if (hasExplicitIsRepo) {
        isFile = !experiment.isRepo;
    } else {
        isFile = Boolean(inferredFilePath);
    }

    const filePath = isFile
        ? String(experiment?.filePath || inferredFilePath || "").trim()
        : "";

    return {
        isFile,
        isRepo: !isFile,
        filePath
    };
};

const hasStoredReadme = (experiment) =>
    Boolean(
        (experiment?.readmeContent && String(experiment.readmeContent).trim()) ||
            (Array.isArray(experiment?.readmeHeadings) && experiment.readmeHeadings.length > 0) ||
            (Array.isArray(experiment?.readmeTokens) && experiment.readmeTokens.length > 0)
    );

const getRepoKey = (repo) =>
    String(repo.htmlUrl || `${repo.ownerUsername || ""}/${repo.name || ""}`).toLowerCase();

const getAllExpectedRepoNames = (experiment) => {
    const names = [];
    const seen = new Set();
    const rawList = [
        experiment?.repositoryName,
        ...(Array.isArray(experiment?.exactRepoNames) ? experiment.exactRepoNames : [])
    ];
    for (const raw of rawList) {
        const cleaned = String(raw || "").trim().replace(/\.git$/i, "");
        const lower = cleaned.toLowerCase();
        if (!cleaned || seen.has(lower)) continue;
        seen.add(lower);
        names.push(cleaned);
    }
    return names;
};

/**
 * Score how well a student repository name matches ANY of an experiment's configured
 * repository names (`repositoryName` + `exactRepoNames`) using exact name, collapsed slug,
 * or multiple exact whole-word matches.
 */
const scoreSingleExpectedRepoName = (experiment, expectedName, repoName) => {
    if (!expectedName || !repoName) return { score: 0, matchedBy: null, confidence: 0 };

    // 1. Exact case-insensitive repository name
    if (repoName.toLowerCase() === expectedName.toLowerCase()) {
        return { score: 1000, matchedBy: "repositoryName", confidence: 100 };
    }

    // 2. Exact collapsed alphanumeric slug (e.g. "19CS404-DBMS-Lab" vs "19cs404_dbms_lab")
    const expectedSlug = toCollapsedSlug(expectedName);
    const repoSlug = toCollapsedSlug(repoName);
    if (expectedSlug && expectedSlug === repoSlug) {
        return { score: 950, matchedBy: "repoSlug", confidence: 98 };
    }

    // 3. Multiple exact whole-word matching between expected repo name & student repo name
    const expectedWords = getDistinctiveWords(expectedName);
    const repoWordSet = new Set(getDistinctiveWords(repoName));
    if (expectedWords.length === 0 || repoWordSet.size === 0) {
        return { score: 0, matchedBy: null, confidence: 0 };
    }

    let exactHits = 0;
    for (const word of expectedWords) {
        if (repoWordSet.has(word)) exactHits++;
    }

    const coverage = exactHits / expectedWords.length;
    const minRequiredHits = expectedWords.length === 1 ? 1 : 2;

    if (exactHits >= minRequiredHits && coverage >= 0.6) {
        const expNum = Number(experiment.experimentNumber);
        const repoAllWords = new Set(splitExactWords(repoName));
        const hasExactNum = Number.isInteger(expNum) && expNum > 0 && repoAllWords.has(String(expNum));
        const rawScore = Math.round(coverage * 70 + exactHits * 8 + (hasExactNum ? 10 : 0));
        return {
            score: rawScore,
            matchedBy: "exactRepoWords",
            confidence: Math.min(95, Math.round(coverage * 85 + (hasExactNum ? 10 : 0)))
        };
    }

    return { score: 0, matchedBy: null, confidence: 0 };
};

const scoreExactRepoWords = (experiment, repo) => {
    const repoName = String(repo.name || "").trim();
    const candidates = getAllExpectedRepoNames(experiment);
    if (!repoName || candidates.length === 0) {
        return { score: 0, matchedBy: null, confidence: 0 };
    }

    let best = { score: 0, matchedBy: null, confidence: 0 };
    for (const expectedName of candidates) {
        const current = scoreSingleExpectedRepoName(experiment, expectedName, repoName);
        if (current.score > best.score) {
            best = current;
            if (best.score >= 1000) break;
        }
    }
    return best;
};

const mapWithConcurrency = async (items, concurrency, worker) => {
    const results = new Array(items.length);
    let nextIndex = 0;

    const runWorker = async () => {
        while (nextIndex < items.length) {
            const current = nextIndex++;
            results[current] = await worker(items[current], current);
        }
    };

    const workerCount = Math.min(Math.max(1, concurrency), items.length);
    await Promise.all(Array.from({ length: workerCount }, runWorker));
    return results;
};

const runRepoNameStages = (experiments, repositories) => {
    const candidates = [];

    experiments.forEach((experiment, expIdx) => {
        const target = resolveExperimentTarget(experiment);
        if (target.isFile) return;

        repositories.forEach((repo) => {
            const match = scoreExactRepoWords(experiment, repo);
            if (match.score > 0) {
                candidates.push({
                    expIdx,
                    repo,
                    repoKey: getRepoKey(repo),
                    score: match.score,
                    matchedBy: match.matchedBy,
                    confidence: match.confidence
                });
            }
        });
    });

    candidates.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.expIdx - b.expIdx;
    });

    const assignedExpIndices = new Set();
    const assignedRepoKeys = new Set();
    const assignments = new Map();

    for (const candidate of candidates) {
        if (assignedExpIndices.has(candidate.expIdx)) continue;
        if (candidate.repoKey && assignedRepoKeys.has(candidate.repoKey)) continue;

        assignedExpIndices.add(candidate.expIdx);
        if (candidate.repoKey) assignedRepoKeys.add(candidate.repoKey);
        assignments.set(candidate.expIdx, candidate);
    }

    const results = experiments.map((experiment, expIdx) => {
        const match = assignments.get(expIdx);
        const target = resolveExperimentTarget(experiment);
        return {
            experimentNumber: experiment.experimentNumber,
            experimentTitle: experiment.experimentTitle,
            repositoryName: experiment.repositoryName,
            exactRepoNames: Array.isArray(experiment.exactRepoNames) ? experiment.exactRepoNames : [],
            isRepo: target.isRepo,
            isFile: target.isFile,
            filePath: target.filePath,
            templateGithubUrl: experiment.githubUrl || "",
            hasReadme: hasStoredReadme(experiment),
            readmeFileName: experiment.readmeFileName || "",
            githubUrl: match ? match.repo.htmlUrl : null,
            matched: Boolean(match),
            matchedBy: match ? match.matchedBy : null,
            matchScore: match ? match.confidence : null,
            matchedFilePath: null
        };
    });

    return { results, assignedExpIndices, assignedRepoKeys };
};

/**
 * Synchronous matching: exact repository name, collapsed slug, and multiple exact repo words.
 */
const matchExperimentsWithRepositories = (experiments, repositories) =>
    runRepoNameStages(experiments, repositories).results;

/**
 * Structured 4-stage matching pipeline:
 * 1. Exact repository name match (isRepo).
 * 2. Exact collapsed slug & multiple exact whole-word repo name match (isRepo).
 * 3. Exact & normalized file path match inside matching repo (isFile).
 * 4. Structured TF-IDF README similarity analysis (fallback for unmatched experiments
 *    with a stored reference README), with IDF weighting across the subject & margin check.
 */
const matchExperimentsWithRepositoriesWithReadme = async (
    experiments,
    repositories,
    {
        getReadme = null,
        getMarkdownFiles = null,
        maxReadmeRepos = 20,
        concurrency = 5
    } = {}
) => {
    const { results, assignedExpIndices, assignedRepoKeys } = runRepoNameStages(
        experiments,
        repositories
    );
    const assignedFileKeys = new Set();

    // Stage 3: Exact & slug-normalized file path match for isFile experiments
    if (typeof getMarkdownFiles === "function") {
        const fileExpIndices = [];
        for (let i = 0; i < experiments.length; i++) {
            if (assignedExpIndices.has(i)) continue;
            const target = resolveExperimentTarget(experiments[i]);
            if (target.isFile && target.filePath) {
                fileExpIndices.push(i);
            }
        }

        if (fileExpIndices.length > 0 && repositories.length > 0) {
            const candidateRepos = repositories.filter((repo) =>
                fileExpIndices.some((expIdx) => {
                    const m = scoreExactRepoWords(experiments[expIdx], repo);
                    return m.score > 0;
                })
            );

            const mdEntries = await mapWithConcurrency(
                candidateRepos,
                concurrency,
                async (repo) => {
                    try {
                        const files = await getMarkdownFiles(repo);
                        return { repo, files: Array.isArray(files) ? files : [] };
                    } catch {
                        return { repo, files: [] };
                    }
                }
            );

            for (const expIdx of fileExpIndices) {
                const exp = experiments[expIdx];
                const expectedPath = resolveExperimentTarget(exp).filePath.toLowerCase();
                const expectedPathSlug = toCollapsedSlug(expectedPath);

                for (const entry of mdEntries) {
                    const repoMatch = scoreExactRepoWords(exp, entry.repo);
                    if (repoMatch.score === 0) continue;

                    const matchedFile = entry.files.find((f) => {
                        if (!f || !f.htmlUrl || !f.path) return false;
                        const fKey = String(f.htmlUrl).toLowerCase();
                        if (assignedFileKeys.has(fKey)) return false;
                        const fPathLower = String(f.path).trim().toLowerCase();
                        return (
                            fPathLower === expectedPath ||
                            (expectedPathSlug && toCollapsedSlug(fPathLower) === expectedPathSlug)
                        );
                    });

                    if (matchedFile) {
                        assignedExpIndices.add(expIdx);
                        assignedFileKeys.add(String(matchedFile.htmlUrl).toLowerCase());
                        results[expIdx] = {
                            ...results[expIdx],
                            githubUrl: matchedFile.htmlUrl,
                            matched: true,
                            matchedBy: "markdownFile",
                            matchScore: 100,
                            matchedFilePath: matchedFile.path
                        };
                        break;
                    }
                }
            }
        }
    }

    // Stage 4: Structured TF-IDF README analysis fallback
    if (typeof getReadme !== "function") {
        return results;
    }

    const unmatchedWithReadme = [];
    for (let i = 0; i < experiments.length; i++) {
        if (!assignedExpIndices.has(i) && hasStoredReadme(experiments[i])) {
            unmatchedWithReadme.push(i);
        }
    }

    if (unmatchedWithReadme.length === 0) {
        return results;
    }

    const idfMap = buildSubjectIdf(experiments);

    // Smart candidate pre-ranking: prefer unassigned repos sharing ANY exact word
    // with unmatched experiments' expected repo names, titles, or stored README tokens.
    const hintWords = new Set();
    for (const expIdx of unmatchedWithReadme) {
        const exp = experiments[expIdx];
        for (const name of getAllExpectedRepoNames(exp)) {
            for (const w of getDistinctiveWords(name)) hintWords.add(w);
        }
        for (const w of getDistinctiveWords(exp.experimentTitle)) hintWords.add(w);
        for (const w of (Array.isArray(exp.readmeTokens) ? exp.readmeTokens.slice(0, 15) : [])) {
            hintWords.add(String(w).toLowerCase());
        }
    }

    const unassignedRepos = repositories
        .filter((repo) => {
            const key = getRepoKey(repo);
            return !(key && assignedRepoKeys.has(key));
        })
        .map((repo) => {
            const repoWords = getDistinctiveWords(`${repo.name || ""} ${repo.description || ""}`);
            let hintHits = 0;
            for (const w of repoWords) {
                if (hintWords.has(w)) hintHits++;
            }
            const updatedMs = repo.updatedAt ? new Date(repo.updatedAt).getTime() || 0 : 0;
            return { repo, hintHits, updatedMs };
        })
        .sort((a, b) => {
            if (b.hintHits !== a.hintHits) return b.hintHits - a.hintHits;
            return b.updatedMs - a.updatedMs;
        })
        .slice(0, maxReadmeRepos);

    if (unassignedRepos.length === 0) {
        return results;
    }

    const readmeEntries = await mapWithConcurrency(
        unassignedRepos,
        concurrency,
        async (item) => {
            try {
                const readme = await getReadme(item.repo);
                return { repo: item.repo, readme: readme || "" };
            } catch {
                return { repo: item.repo, readme: "" };
            }
        }
    );

    // Score every (unmatched experiment, candidate repo) pair with IDF-weighted similarity
    const perExperimentScores = new Map();
    for (const expIdx of unmatchedWithReadme) {
        const exp = experiments[expIdx];
        const scored = [];
        for (const entry of readmeEntries) {
            if (!entry.readme) continue;
            const sim = computeReadmeSimilarity(exp, entry.readme, { idfMap });
            if (sim.score >= README_MARGIN_THRESHOLD) {
                scored.push({
                    expIdx,
                    repo: entry.repo,
                    repoKey: getRepoKey(entry.repo),
                    score: sim.score,
                    breakdown: sim.breakdown
                });
            }
        }
        scored.sort((a, b) => b.score - a.score);
        perExperimentScores.set(expIdx, scored);
    }

    // Apply strong threshold (>= 28) OR clear-winner margin check (>= 22 & ahead of 2nd by >= 10)
    const readmeCandidates = [];
    for (const [, scored] of perExperimentScores.entries()) {
        if (scored.length === 0) continue;
        const best = scored[0];
        const secondScore = scored.length > 1 ? scored[1].score : 0;
        const passesStrong = best.score >= README_STRONG_THRESHOLD;
        const passesMargin =
            best.score >= README_MARGIN_THRESHOLD &&
            best.score - secondScore >= README_CLEAR_MARGIN;

        if (passesStrong || passesMargin) {
            for (const item of scored) {
                if (item.score >= README_STRONG_THRESHOLD || item === best) {
                    readmeCandidates.push(item);
                }
            }
        }
    }

    readmeCandidates.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.expIdx - b.expIdx;
    });

    for (const candidate of readmeCandidates) {
        if (assignedExpIndices.has(candidate.expIdx)) continue;
        if (candidate.repoKey && assignedRepoKeys.has(candidate.repoKey)) continue;

        assignedExpIndices.add(candidate.expIdx);
        if (candidate.repoKey) assignedRepoKeys.add(candidate.repoKey);

        results[candidate.expIdx] = {
            ...results[candidate.expIdx],
            githubUrl: candidate.repo.htmlUrl,
            matched: true,
            matchedBy: "readme",
            matchScore: candidate.score
        };
    }

    return results;
};

module.exports = {
    resolveExperimentTarget,
    splitExactWords,
    matchExperimentsWithRepositories,
    matchExperimentsWithRepositoriesWithReadme
};
