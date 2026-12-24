const MAX_REGEX_LENGTH = 80;
const PHASE1_THRESHOLD = 14;
const PHASE2_THRESHOLD = 16;

const TITLE_STOPWORDS = new Set([
    "a", "an", "the", "and", "or", "of", "in", "on", "to", "for", "with",
    "using", "by", "from", "is", "are", "via", "into", "lab", "experiment",
    "exp", "program", "implement", "implementation", "write", "code",
    "build", "create", "study", "verify"
]);

const normalizeText = (value) =>
    String(value || "")
        .toLowerCase()
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

const escapeRegex = (value) =>
    String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Compile a keyword entry into a safe matcher.
 * Supports `/pattern/flags` syntax (with stateful `g`/`y` flags stripped)
 * as well as literal phrases with word-boundary matching.
 */
const compileKeywordMatcher = (rawKeyword) => {
    const raw = String(rawKeyword || "").trim();
    if (!raw) return null;

    const regexSyntaxMatch = raw.match(/^\/(.+)\/([gimsuy]*)$/);
    if (regexSyntaxMatch) {
        const [, pattern, flags] = regexSyntaxMatch;
        if (pattern.length > 0 && pattern.length <= MAX_REGEX_LENGTH) {
            try {
                const safeFlags = flags.replace(/[gy]/g, "") || "i";
                const regex = new RegExp(pattern, safeFlags);
                return {
                    raw,
                    norm: "",
                    isRegex: true,
                    regex
                };
            } catch {
                // Fall back to literal matching if user-supplied regex is invalid.
            }
        }
    }

    const lower = raw.toLowerCase();
    const norm = normalizeText(lower);
    let boundaryRegex = null;
    if (norm && /^[a-z0-9\s]+$/.test(norm)) {
        const pattern = escapeRegex(norm).replace(/\s+/g, "[\\s_-]+");
        boundaryRegex = new RegExp(`\\b${pattern}\\b`, "i");
    }

    return {
        raw: lower,
        norm,
        isRegex: false,
        regex: boundaryRegex
    };
};

const extractSignificantTokens = (title) => {
    const norm = normalizeText(title).replace(/[^a-z0-9\s]/g, " ");
    const tokens = [];
    const seen = new Set();

    for (const part of norm.split(/\s+/)) {
        if (!part || part.length < 2 || TITLE_STOPWORDS.has(part) || seen.has(part)) {
            continue;
        }
        seen.add(part);
        tokens.push(part);
    }

    return tokens;
};

const buildExperimentNumberRegex = (experimentNumber) => {
    const num = Number(experimentNumber);
    if (!Number.isInteger(num) || num <= 0) return null;
    return new RegExp(
        `\\b(?:exp(?:eriment)?|ex|lab)[\\s._-]*0*${num}\\b`,
        "i"
    );
};

const testMatcherOnText = (matcher, rawText, normText) => {
    if (!rawText) return false;
    if (matcher.regex && matcher.regex.test(rawText)) {
        return "boundary_or_regex";
    }
    if (!matcher.isRegex) {
        if (rawText.includes(matcher.raw) || (matcher.norm && normText.includes(matcher.norm))) {
            return "substring";
        }
    }
    return false;
};

const scoreRepoPhase1 = (experiment, repo) => {
    const expectedName = String(experiment.repositoryName || "").trim().toLowerCase();
    const repoNameRaw = String(repo.name || "").trim().toLowerCase();
    const repoNameNorm = normalizeText(repo.name);
    const repoDescRaw = String(repo.description || "").toLowerCase();
    const repoDescNorm = normalizeText(repo.description);

    // 1. Exact repository name match always wins
    if (expectedName && repoNameRaw === expectedName) {
        return {
            score: 1000,
            matchedBy: "repositoryName",
            matchedKeywords: []
        };
    }

    let score = 0;
    const matchedKeywords = [];
    const keywords = Array.isArray(experiment.keywords) ? experiment.keywords : [];

    // 2. Multi-keyword & regex matching on repo name and description
    for (const rawKw of keywords) {
        const matcher = compileKeywordMatcher(rawKw);
        if (!matcher) continue;

        if (!matcher.isRegex && (repoNameRaw === matcher.raw || (matcher.norm && repoNameNorm === matcher.norm))) {
            score += 35;
            matchedKeywords.push(matcher.raw);
            continue;
        }

        const nameHit = testMatcherOnText(matcher, repoNameRaw, repoNameNorm);
        if (nameHit === "boundary_or_regex") {
            score += 22;
            matchedKeywords.push(matcher.raw);
            continue;
        }
        if (nameHit === "substring") {
            score += 12;
            matchedKeywords.push(matcher.raw);
            continue;
        }

        const descHit = testMatcherOnText(matcher, repoDescRaw, repoDescNorm);
        if (descHit === "boundary_or_regex") {
            score += 10;
            matchedKeywords.push(matcher.raw);
        } else if (descHit === "substring") {
            score += 5;
            matchedKeywords.push(matcher.raw);
        }
    }

    if (matchedKeywords.length >= 2) {
        score += 8 * (matchedKeywords.length - 1);
    }

    // 3. Significant experiment title token overlap
    const titleTokens = extractSignificantTokens(experiment.experimentTitle);
    let titleTokensMatched = 0;
    for (const token of titleTokens) {
        const tokenRegex = new RegExp(`\\b${escapeRegex(token)}\\b`, "i");
        if (tokenRegex.test(repoNameNorm) || repoNameRaw.includes(token)) {
            score += 8;
            titleTokensMatched++;
        } else if (tokenRegex.test(repoDescNorm) || repoDescRaw.includes(token)) {
            score += 4;
            titleTokensMatched++;
        }
    }

    if (titleTokens.length >= 2 && titleTokensMatched / titleTokens.length >= 0.5) {
        score += 12;
    }

    // 4. Experiment number signal (e.g., exp-01, experiment 1)
    const expNumRegex = buildExperimentNumberRegex(experiment.experimentNumber);
    if (expNumRegex) {
        if (expNumRegex.test(repoNameRaw)) {
            score += 14;
        } else if (expNumRegex.test(repoDescRaw)) {
            score += 6;
        }
    }

    return {
        score,
        matchedBy: score >= PHASE1_THRESHOLD ? "title_keyword" : null,
        matchedKeywords
    };
};

const extractReadmeSections = (markdown) => {
    const raw = String(markdown || "");
    if (!raw) return { headings: "", body: "" };

    const headingsList = [];
    const bodyLines = [];

    for (const line of raw.split(/\r?\n/)) {
        const headingMatch = line.match(/^#{1,6}\s+(.+)$/);
        if (headingMatch) {
            headingsList.push(headingMatch[1].trim());
        } else {
            bodyLines.push(line);
        }
    }

    return {
        headings: headingsList.join("\n"),
        body: bodyLines.join("\n")
    };
};

const scoreRepoPhase2Readme = (experiment, repo, readmeText, basePhase1Score = 0) => {
    if (!readmeText) {
        return { score: 0, matchedKeywords: [] };
    }

    const { headings, body } = extractReadmeSections(readmeText);
    const headingsLower = headings.toLowerCase();
    const headingsNorm = normalizeText(headings);
    const bodyLower = body.toLowerCase();
    const bodyNorm = normalizeText(body);

    let score = basePhase1Score;
    const matchedKeywords = [];
    const keywords = Array.isArray(experiment.keywords) ? experiment.keywords : [];

    for (const rawKw of keywords) {
        const matcher = compileKeywordMatcher(rawKw);
        if (!matcher) continue;

        const headingHit = testMatcherOnText(matcher, headingsLower, headingsNorm);
        if (headingHit) {
            score += headingHit === "boundary_or_regex" ? 24 : 16;
            matchedKeywords.push(matcher.raw);
            continue;
        }

        const bodyHit = testMatcherOnText(matcher, bodyLower, bodyNorm);
        if (bodyHit) {
            score += bodyHit === "boundary_or_regex" ? 12 : 7;
            matchedKeywords.push(matcher.raw);
        }
    }

    if (matchedKeywords.length >= 2) {
        score += 8 * (matchedKeywords.length - 1);
    }

    const titleTokens = extractSignificantTokens(experiment.experimentTitle);
    let titleTokensMatched = 0;
    for (const token of titleTokens) {
        const tokenRegex = new RegExp(`\\b${escapeRegex(token)}\\b`, "i");
        if (tokenRegex.test(headingsNorm)) {
            score += 8;
            titleTokensMatched++;
        } else if (tokenRegex.test(bodyNorm)) {
            score += 3;
            titleTokensMatched++;
        }
    }

    if (titleTokens.length >= 2 && titleTokensMatched / titleTokens.length >= 0.5) {
        score += 10;
    }

    const expNumRegex = buildExperimentNumberRegex(experiment.experimentNumber);
    if (expNumRegex) {
        if (expNumRegex.test(headings)) {
            score += 14;
        } else if (expNumRegex.test(body)) {
            score += 6;
        }
    }

    return {
        score,
        matchedKeywords
    };
};

const getRepoKey = (repo) =>
    String(repo.htmlUrl || `${repo.ownerUsername || ""}/${repo.name || ""}`).toLowerCase();

const assignPairsGreedily = (candidates, assignedExpIndices, assignedRepoKeys) => {
    candidates.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.matchedKeywords.length !== a.matchedKeywords.length) {
            return b.matchedKeywords.length - a.matchedKeywords.length;
        }
        return a.expIdx - b.expIdx;
    });

    const assignments = new Map();
    for (const candidate of candidates) {
        if (assignedExpIndices.has(candidate.expIdx)) continue;
        if (candidate.repoKey && assignedRepoKeys.has(candidate.repoKey)) continue;

        assignedExpIndices.add(candidate.expIdx);
        if (candidate.repoKey) {
            assignedRepoKeys.add(candidate.repoKey);
        }
        assignments.set(candidate.expIdx, candidate);
    }

    return assignments;
};

const runPhase1 = (experiments, repositories) => {
    const candidates = [];
    const weakScores = new Map(); // `${expIdx}:${repoIdx}` -> score

    experiments.forEach((experiment, expIdx) => {
        repositories.forEach((repo, repoIdx) => {
            const result = scoreRepoPhase1(experiment, repo);
            if (result.score > 0) {
                weakScores.set(`${expIdx}:${repoIdx}`, result.score);
            }
            if (result.score >= PHASE1_THRESHOLD) {
                candidates.push({
                    expIdx,
                    repoIdx,
                    repo,
                    repoKey: getRepoKey(repo),
                    score: result.score,
                    matchedBy: result.matchedBy,
                    matchedKeywords: result.matchedKeywords
                });
            }
        });
    });

    const assignedExpIndices = new Set();
    const assignedRepoKeys = new Set();
    const assignments = assignPairsGreedily(
        candidates,
        assignedExpIndices,
        assignedRepoKeys
    );

    const results = experiments.map((experiment, expIdx) => {
        const match = assignments.get(expIdx);
        return {
            experimentNumber: experiment.experimentNumber,
            experimentTitle: experiment.experimentTitle,
            repositoryName: experiment.repositoryName,
            keywords: Array.isArray(experiment.keywords) ? experiment.keywords : [],
            githubUrl: match ? match.repo.htmlUrl : null,
            matched: Boolean(match),
            matchedBy: match ? match.matchedBy : null,
            matchedKeywords: match ? match.matchedKeywords : []
        };
    });

    return {
        results,
        assignedExpIndices,
        assignedRepoKeys,
        weakScores
    };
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

/**
 * Synchronous Phase 1 matching (exact repositoryName + title/description multi-keyword & regex).
 */
const matchExperimentsWithRepositories = (experiments, repositories) =>
    runPhase1(experiments, repositories).results;

/**
 * Two-phase hybrid matching:
 * Phase 1: In-memory exact + multi-keyword/regex/title scoring across repo metadata.
 * Phase 2: Targeted README fetch & regex/heading/body analysis ONLY for unmatched experiments.
 */
const matchExperimentsWithRepositoriesWithReadme = async (
    experiments,
    repositories,
    { getReadme = null, maxReadmeRepos = 12, concurrency = 5 } = {}
) => {
    const {
        results,
        assignedExpIndices,
        assignedRepoKeys,
        weakScores
    } = runPhase1(experiments, repositories);

    if (typeof getReadme !== "function") {
        return results;
    }

    const unmatchedExpIndices = [];
    for (let i = 0; i < experiments.length; i++) {
        if (!assignedExpIndices.has(i)) {
            unmatchedExpIndices.push(i);
        }
    }

    if (unmatchedExpIndices.length === 0) {
        return results;
    }

    const unassignedRepos = [];
    repositories.forEach((repo, repoIdx) => {
        const key = getRepoKey(repo);
        if (key && assignedRepoKeys.has(key)) return;

        let maxWeakScore = 0;
        for (const expIdx of unmatchedExpIndices) {
            const ws = weakScores.get(`${expIdx}:${repoIdx}`) || 0;
            if (ws > maxWeakScore) maxWeakScore = ws;
        }

        const updatedMs = repo.updatedAt ? new Date(repo.updatedAt).getTime() || 0 : 0;
        unassignedRepos.push({ repo, repoIdx, maxWeakScore, updatedMs });
    });

    if (unassignedRepos.length === 0) {
        return results;
    }

    // Prioritize repos with weak metadata clues first, then most recently updated
    unassignedRepos.sort((a, b) => {
        if (b.maxWeakScore !== a.maxWeakScore) return b.maxWeakScore - a.maxWeakScore;
        return b.updatedMs - a.updatedMs;
    });

    const candidateRepos = unassignedRepos.slice(0, maxReadmeRepos);

    const readmeEntries = await mapWithConcurrency(
        candidateRepos,
        concurrency,
        async (item) => {
            try {
                const content = await getReadme(item.repo);
                return { ...item, readme: content || "" };
            } catch {
                return { ...item, readme: "" };
            }
        }
    );

    const phase2Candidates = [];
    for (const expIdx of unmatchedExpIndices) {
        const experiment = experiments[expIdx];
        for (const entry of readmeEntries) {
            if (!entry.readme) continue;
            const baseScore = weakScores.get(`${expIdx}:${entry.repoIdx}`) || 0;
            const { score, matchedKeywords } = scoreRepoPhase2Readme(
                experiment,
                entry.repo,
                entry.readme,
                baseScore
            );
            if (score >= PHASE2_THRESHOLD) {
                phase2Candidates.push({
                    expIdx,
                    repoIdx: entry.repoIdx,
                    repo: entry.repo,
                    repoKey: getRepoKey(entry.repo),
                    score,
                    matchedBy: "readme",
                    matchedKeywords
                });
            }
        }
    }

    const phase2Assignments = assignPairsGreedily(
        phase2Candidates,
        assignedExpIndices,
        assignedRepoKeys
    );

    for (const [expIdx, match] of phase2Assignments.entries()) {
        results[expIdx] = {
            ...results[expIdx],
            githubUrl: match.repo.htmlUrl,
            matched: true,
            matchedBy: "readme",
            matchedKeywords: match.matchedKeywords
        };
    }

    return results;
};

module.exports = {
    matchExperimentsWithRepositories,
    matchExperimentsWithRepositoriesWithReadme
};
