const MAX_REGEX_LENGTH = 80;
const PHASE1_THRESHOLD = 14;
const MD_FILE_THRESHOLD = 14;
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
    // Use non-alphanumeric boundaries so underscores (e.g. Experiment5_Subqueries_Views) still match.
    return new RegExp(
        `(?:^|[^a-z0-9])(?:exp(?:eriment)?|ex|lab)[\\s._-]*0*${num}(?=$|[^a-z0-9])`,
        "i"
    );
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

const buildStandaloneNumberRegex = (experimentNumber) => {
    const num = Number(experimentNumber);
    if (!Number.isInteger(num) || num <= 0) return null;
    return new RegExp(`(?:^|[\\s._/-])0*${num}(?:[\\s._/-]|$)`);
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

const isRootReadme = (mdFile) =>
    Boolean(
        mdFile &&
            typeof mdFile.path === "string" &&
            !mdFile.path.includes("/") &&
            /^readme\.md$/i.test(mdFile.fileName || mdFile.path)
    );

const scoreMarkdownFile = (experiment, mdFile) => {
    const filePath = String(mdFile.path || "");
    const fileName = String(mdFile.fileName || filePath.split("/").pop() || "");
    const baseName = fileName.replace(/\.md$/i, "");
    const dirPath = filePath.includes("/")
        ? filePath.slice(0, filePath.lastIndexOf("/"))
        : "";

    const baseLower = baseName.toLowerCase();
    const baseNorm = normalizeText(baseName);
    const dirLower = dirPath.toLowerCase();
    const dirNorm = normalizeText(dirPath);
    const fullLower = filePath.toLowerCase();

    const expectedRaw = String(experiment.repositoryName || "").trim().toLowerCase();
    const expectedBase = expectedRaw
        .split("/")
        .pop()
        .replace(/\.md$/i, "");
    const expectedNorm = normalizeText(expectedBase);
    const expectedFilePath = resolveExperimentTarget(experiment).filePath;
    const expectedFilePathLower = expectedFilePath.toLowerCase();
    const expectedDirLower = expectedFilePath.includes("/")
        ? expectedFilePath.slice(0, expectedFilePath.lastIndexOf("/")).toLowerCase()
        : "";

    // 1. Exact relative path match from experiment's GitHub /blob/.../*.md URL
    if (expectedFilePathLower && fullLower === expectedFilePathLower) {
        return { score: 1000, matchedKeywords: [] };
    }

    // 2. Exact .md filename match against configured repositoryName / file path
    if (
        expectedRaw &&
        (fileName.toLowerCase() === expectedRaw ||
            (baseLower === expectedBase && (expectedRaw.endsWith(".md") || expectedRaw.includes("/"))) ||
            fullLower === expectedRaw)
    ) {
        return { score: 1000, matchedKeywords: [] };
    }

    let score = 0;
    const matchedKeywords = [];

    // Strong boost if the experiment's template folder name matches (e.g. Experiment5_Subqueries_Views/...)
    if (expectedDirLower && dirLower === expectedDirLower) {
        score += 60;
    } else if (expectedDirLower && dirNorm) {
        const expectedDirTokens = extractSignificantTokens(expectedDirLower);
        let dirHits = 0;
        for (const token of expectedDirTokens) {
            const tokenRegex = new RegExp(`\\b${escapeRegex(token)}\\b`, "i");
            if (tokenRegex.test(dirNorm) || tokenRegex.test(baseNorm)) {
                score += 10;
                dirHits++;
            }
        }
        if (expectedDirTokens.length >= 2 && dirHits / expectedDirTokens.length >= 0.5) {
            score += 12;
        }
    }

    if (expectedBase && expectedRaw.endsWith(".md") && expectedNorm && baseNorm.includes(expectedNorm)) {
        score += 35;
    }

    // 2. Multi-keyword & regex matching on .md filename and folder path
    const keywords = Array.isArray(experiment.keywords) ? experiment.keywords : [];
    for (const rawKw of keywords) {
        const matcher = compileKeywordMatcher(rawKw);
        if (!matcher) continue;

        if (
            !matcher.isRegex &&
            (baseLower === matcher.raw || (matcher.norm && baseNorm === matcher.norm))
        ) {
            score += 35;
            matchedKeywords.push(matcher.raw);
            continue;
        }

        const nameHit = testMatcherOnText(matcher, baseLower, baseNorm);
        if (nameHit === "boundary_or_regex") {
            score += 24;
            matchedKeywords.push(matcher.raw);
            continue;
        }
        if (nameHit === "substring") {
            score += 14;
            matchedKeywords.push(matcher.raw);
            continue;
        }

        const dirHit = testMatcherOnText(matcher, dirLower, dirNorm);
        if (dirHit === "boundary_or_regex") {
            score += 12;
            matchedKeywords.push(matcher.raw);
        } else if (dirHit === "substring") {
            score += 6;
            matchedKeywords.push(matcher.raw);
        }
    }

    if (matchedKeywords.length >= 2) {
        score += 8 * (matchedKeywords.length - 1);
    }

    // 3. Significant experiment title token overlap on filename & folder path
    const titleTokens = extractSignificantTokens(experiment.experimentTitle);
    let titleTokensMatched = 0;
    for (const token of titleTokens) {
        const tokenRegex = new RegExp(`\\b${escapeRegex(token)}\\b`, "i");
        if (tokenRegex.test(baseNorm) || baseLower.includes(token)) {
            score += 10;
            titleTokensMatched++;
        } else if (tokenRegex.test(dirNorm) || dirLower.includes(token)) {
            score += 5;
            titleTokensMatched++;
        }
    }

    if (titleTokens.length >= 2 && titleTokensMatched / titleTokens.length >= 0.5) {
        score += 12;
    }

    // 4. Experiment number signal (e.g., exp-01.md, 01-binary-search.md, lab4/readme.md)
    const expNumRegex = buildExperimentNumberRegex(experiment.experimentNumber);
    const standaloneNumRegex = buildStandaloneNumberRegex(experiment.experimentNumber);
    if (expNumRegex && expNumRegex.test(baseLower)) {
        score += 18;
    } else if (standaloneNumRegex && standaloneNumRegex.test(baseLower)) {
        score += 14;
    } else if (expNumRegex && expNumRegex.test(dirLower)) {
        score += 10;
    } else if (standaloneNumRegex && standaloneNumRegex.test(dirLower)) {
        score += 6;
    }

    return { score, matchedKeywords };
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

const runPhase1 = (experiments, repositories, { sharedRepoNames = new Set() } = {}) => {
    const candidates = [];
    const weakScores = new Map(); // `${expIdx}:${repoIdx}` -> score

    experiments.forEach((experiment, expIdx) => {
        const target = resolveExperimentTarget(experiment);
        // isFile experiments are matched against repository .md files in Phase 1.5, never locked to a repo root in Phase 1.
        if (target.isFile && sharedRepoNames.size > 0) {
            return;
        }
        const expectedName = String(experiment.repositoryName || "").trim().toLowerCase();
        // Skip locking a shared multi-experiment repo to a single experiment in Phase 1
        // so all experiments sharing it can match individual .md files in Phase 1.5.
        if (expectedName && sharedRepoNames.has(expectedName)) {
            return;
        }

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
        const target = resolveExperimentTarget(experiment);
        return {
            experimentNumber: experiment.experimentNumber,
            experimentTitle: experiment.experimentTitle,
            repositoryName: experiment.repositoryName,
            isRepo: target.isRepo,
            isFile: target.isFile,
            filePath: target.filePath,
            keywords: Array.isArray(experiment.keywords) ? experiment.keywords : [],
            githubUrl: match ? match.repo.htmlUrl : null,
            matched: Boolean(match),
            matchedBy: match ? match.matchedBy : null,
            matchedKeywords: match ? match.matchedKeywords : [],
            matchedFilePath: null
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
 * Three-phase hybrid matching:
 * Phase 1: In-memory exact + multi-keyword/regex/title scoring across repo metadata.
 * Phase 1.5: Multi-.md file matching inside shared/candidate repos (allows multiple
 *            experiments to map to distinct .md blob URLs inside the same repository).
 * Phase 2: Targeted README fetch & regex/heading/body analysis for remaining unmatched experiments.
 */
const matchExperimentsWithRepositoriesWithReadme = async (
    experiments,
    repositories,
    {
        getReadme = null,
        getMarkdownFiles = null,
        maxReadmeRepos = 12,
        maxMarkdownRepos = 8,
        concurrency = 5
    } = {}
) => {
    // Detect repository names intentionally shared by 2+ experiments (multi-.md repo pattern)
    const repoNameCounts = new Map();
    for (const exp of experiments) {
        const name = String(exp.repositoryName || "").trim().toLowerCase();
        if (!name || name.endsWith(".md")) continue;
        repoNameCounts.set(name, (repoNameCounts.get(name) || 0) + 1);
    }

    const sharedRepoNames = new Set();
    if (typeof getMarkdownFiles === "function") {
        for (const [name, count] of repoNameCounts.entries()) {
            if (count >= 2) sharedRepoNames.add(name);
        }
        // Any experiment explicitly flagged isFile (or referencing a /blob/ or /tree/ URL) routes to Phase 1.5.
        for (const exp of experiments) {
            const name = String(exp.repositoryName || "").trim().toLowerCase();
            const target = resolveExperimentTarget(exp);
            if (name && target.isFile) {
                sharedRepoNames.add(name);
            }
        }
    }

    const {
        results,
        assignedExpIndices,
        assignedRepoKeys,
        weakScores
    } = runPhase1(experiments, repositories, { sharedRepoNames });

    const getUnmatchedExpIndices = () => {
        const list = [];
        for (let i = 0; i < experiments.length; i++) {
            if (!assignedExpIndices.has(i)) list.push(i);
        }
        return list;
    };

    // Phase 1.5: Inspect .md files inside shared or candidate repos for unmatched experiments
    let unmatchedExpIndices = getUnmatchedExpIndices();
    if (typeof getMarkdownFiles === "function" && unmatchedExpIndices.length > 0 && repositories.length > 0) {
        const mdCandidateRepos = repositories.map((repo, repoIdx) => {
            const repoNameLower = String(repo.name || "").trim().toLowerCase();
            const isShared = sharedRepoNames.has(repoNameLower);
            const matchesUnmatchedExpected = unmatchedExpIndices.some((expIdx) => {
                const expRepo = String(experiments[expIdx].repositoryName || "").trim().toLowerCase();
                return expRepo && (repoNameLower === expRepo || expRepo.startsWith(`${repoNameLower}/`));
            });
            let maxWeakScore = 0;
            for (const expIdx of unmatchedExpIndices) {
                const ws = weakScores.get(`${expIdx}:${repoIdx}`) || 0;
                if (ws > maxWeakScore) maxWeakScore = ws;
            }
            const updatedMs = repo.updatedAt ? new Date(repo.updatedAt).getTime() || 0 : 0;
            const repoKey = getRepoKey(repo);
            const isAlreadyAssignedRepo = Boolean(repoKey && assignedRepoKeys.has(repoKey));

            return {
                repo,
                repoIdx,
                isShared,
                matchesUnmatchedExpected,
                isAlreadyAssignedRepo,
                maxWeakScore,
                updatedMs
            };
        });

        // Prioritize shared repos and repos explicitly referenced by unmatched experiments,
        // then unassigned repos with weak clues, then most recently updated.
        mdCandidateRepos.sort((a, b) => {
            if (a.isShared !== b.isShared) return a.isShared ? -1 : 1;
            if (a.matchesUnmatchedExpected !== b.matchesUnmatchedExpected) {
                return a.matchesUnmatchedExpected ? -1 : 1;
            }
            if (a.isAlreadyAssignedRepo !== b.isAlreadyAssignedRepo) {
                return a.isAlreadyAssignedRepo ? 1 : -1;
            }
            if (b.maxWeakScore !== a.maxWeakScore) return b.maxWeakScore - a.maxWeakScore;
            return b.updatedMs - a.updatedMs;
        });

        const reposToScan = mdCandidateRepos.slice(0, maxMarkdownRepos);
        const mdEntries = await mapWithConcurrency(
            reposToScan,
            concurrency,
            async (item) => {
                try {
                    const files = await getMarkdownFiles(item.repo);
                    const nonReadmeFiles = (Array.isArray(files) ? files : []).filter(
                        (file) => file && file.htmlUrl && !isRootReadme(file)
                    );
                    return { ...item, files: nonReadmeFiles };
                } catch {
                    return { ...item, files: [] };
                }
            }
        );

        const mdCandidates = [];
        for (const entry of mdEntries) {
            if (entry.files.length === 0) continue;
            for (const expIdx of unmatchedExpIndices) {
                const experiment = experiments[expIdx];
                for (const mdFile of entry.files) {
                    const { score, matchedKeywords } = scoreMarkdownFile(experiment, mdFile);
                    if (score >= MD_FILE_THRESHOLD) {
                        mdCandidates.push({
                            expIdx,
                            repoIdx: entry.repoIdx,
                            repo: entry.repo,
                            mdFile,
                            // Uniqueness is per .md file URL so one repo can serve many experiments!
                            repoKey: String(mdFile.htmlUrl).toLowerCase(),
                            score,
                            matchedBy: "markdownFile",
                            matchedKeywords
                        });
                    }
                }
            }
        }

        const assignedFileKeys = new Set();
        const mdAssignments = assignPairsGreedily(
            mdCandidates,
            assignedExpIndices,
            assignedFileKeys
        );

        for (const [expIdx, match] of mdAssignments.entries()) {
            results[expIdx] = {
                ...results[expIdx],
                githubUrl: match.mdFile.htmlUrl,
                matched: true,
                matchedBy: "markdownFile",
                matchedKeywords: match.matchedKeywords,
                matchedFilePath: match.mdFile.path
            };
        }
    }

    if (typeof getReadme !== "function") {
        return results;
    }

    unmatchedExpIndices = getUnmatchedExpIndices();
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
    resolveExperimentTarget,
    matchExperimentsWithRepositories,
    matchExperimentsWithRepositoriesWithReadme
};
