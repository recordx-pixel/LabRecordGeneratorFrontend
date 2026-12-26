const MAX_README_CHARS = 12000;
const MAX_HEADINGS = 40;
const MAX_TOKENS = 100;

const STOPWORDS = new Set([
    "a", "an", "the", "and", "or", "of", "in", "on", "to", "for", "with", "using",
    "by", "from", "is", "are", "was", "were", "be", "been", "being", "via", "into",
    "that", "this", "these", "those", "it", "its", "as", "at", "but", "if", "not",
    "no", "can", "will", "would", "should", "could", "has", "have", "had", "do",
    "does", "did", "all", "any", "each", "more", "most", "some", "such", "than",
    "then", "when", "where", "which", "who", "how", "what", "why", "also", "only",
    "other", "over", "under", "up", "down", "out", "about", "after", "before",
    "between", "through", "during", "above", "below", "here", "there", "we", "you",
    "your", "our", "they", "their", "them", "i", "my", "me", "he", "she", "him",
    "her", "http", "https", "www", "com", "org", "github", "git", "repo", "repository",
    "readme", "md", "png", "jpg", "jpeg", "svg", "gif", "img", "src", "alt", "href",
    "div", "span", "br", "hr", "true", "false", "null", "undefined", "lab", "experiment",
    "exp", "ex", "aim", "objective", "procedure", "output", "result", "program", "code",
    "step", "steps", "run", "running", "install", "installation", "usage", "example",
    "note", "notes", "file", "files", "folder", "clone", "screenshot", "screenshots",
    "table", "content", "contents", "index", "summary", "overview", "description",
    "section", "write", "create", "build", "make", "implement", "implementation",
    "execute", "verify", "verification", "study", "given", "following", "below", "above"
]);

const AIM_HEADING_PATTERN = /\b(aim|objective|objectives|problem statement|purpose|goal|overview|description|task)\b/i;

const normalizeText = (value) =>
    String(value || "")
        .toLowerCase()
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[-_./]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

const stripNoiseForTokens = (markdown) =>
    String(markdown || "")
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, " $1 ")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, " $1 ")
        .replace(/https?:\/\/\S+/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/[`*_~>#|(){}[\]\\/.,;:!?"'=+]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

const tokenizeClean = (text) => {
    const cleaned = stripNoiseForTokens(text)
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .toLowerCase();
    const tokens = [];

    for (const rawPart of cleaned.split(/\s+/)) {
        const part = rawPart.replace(/^-+|-+$/g, "");
        if (!part || part.length < 2 || STOPWORDS.has(part)) continue;
        if (/^\d+$/.test(part)) continue;
        tokens.push(part);
    }

    return tokens;
};

/**
 * Stage 1: Parse raw Markdown into semantic sections.
 */
const extractSections = (markdown) => {
    const raw = String(markdown || "").slice(0, MAX_README_CHARS);
    const lines = raw.split(/\r?\n/);

    let title = "";
    const headings = [];
    const seenHeadings = new Set();
    const aimLines = [];
    const bodyLines = [];
    const codeLines = [];

    let inCodeFence = false;
    let inAimSection = false;

    for (const line of lines) {
        if (/^```/.test(line.trim())) {
            inCodeFence = !inCodeFence;
            continue;
        }

        if (inCodeFence) {
            codeLines.push(line);
            continue;
        }

        const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
        if (headingMatch) {
            const level = headingMatch[1].length;
            const cleanedHeading = normalizeText(stripNoiseForTokens(headingMatch[2])).slice(0, 120);

            if (!title && level === 1 && cleanedHeading) {
                title = cleanedHeading;
            }
            if (cleanedHeading && cleanedHeading.length >= 2 && !seenHeadings.has(cleanedHeading)) {
                seenHeadings.add(cleanedHeading);
                if (headings.length < MAX_HEADINGS) headings.push(cleanedHeading);
            }

            inAimSection = AIM_HEADING_PATTERN.test(cleanedHeading);
            continue;
        }

        if (inAimSection) {
            aimLines.push(line);
        } else {
            bodyLines.push(line);
        }
    }

    return {
        title,
        headings,
        aim: aimLines.join("\n"),
        body: bodyLines.join("\n"),
        code: codeLines.join("\n")
    };
};

/**
 * Stage 2: Extract structurally weighted term counts from parsed sections.
 */
const extractWeightedTerms = (sections) => {
    const weights = new Map();

    const addText = (text, sectionWeight) => {
        if (!text) return;
        const counts = new Map();
        for (const token of tokenizeClean(text)) {
            counts.set(token, (counts.get(token) || 0) + 1);
        }
        for (const [token, count] of counts.entries()) {
            // Log dampening prevents repeated boilerplate words from dominating.
            const contribution = sectionWeight * (1 + Math.log(count));
            weights.set(token, (weights.get(token) || 0) + contribution);
        }
    };

    addText(sections.title, 4.0);
    addText(sections.aim, 3.0);
    addText(sections.headings.join(" "), 2.5);
    addText(sections.code, 1.5);
    addText(sections.body, 1.0);

    return weights;
};

const extractHeadings = (markdown) => extractSections(markdown).headings;

const extractTopTokens = (markdown, limit = MAX_TOKENS) => {
    const weighted = extractWeightedTerms(extractSections(markdown));
    return [...weighted.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, limit)
        .map(([token]) => token);
};

const extractBigrams = (text) => {
    const words = tokenizeClean(text);
    const bigrams = new Set();
    for (let i = 0; i < words.length - 1; i++) {
        bigrams.add(`${words[i]} ${words[i + 1]}`);
    }
    return bigrams;
};

/**
 * Stage 3: Build Inverse Document Frequency (IDF) across all experiments in a subject
 * so common subject-wide terms ("sql", "dbms", "query") are down-weighted and
 * experiment-specific terms ("subquery", "trigger", "dijkstra") are boosted.
 */
const buildSubjectIdf = (experiments = []) => {
    const docFreq = new Map();
    let docCount = 0;

    for (const exp of experiments) {
        const tokens =
            Array.isArray(exp?.readmeTokens) && exp.readmeTokens.length > 0
                ? exp.readmeTokens
                : exp?.readmeContent
                  ? extractTopTokens(exp.readmeContent, MAX_TOKENS)
                  : [];
        if (tokens.length === 0) continue;

        docCount++;
        for (const token of new Set(tokens)) {
            docFreq.set(token, (docFreq.get(token) || 0) + 1);
        }
    }

    const idfMap = new Map();
    if (docCount <= 1) return idfMap;

    for (const [token, df] of docFreq.entries()) {
        // Smoothed IDF: terms in every doc get ~1.0, rare terms get ~ln(N+1) + 1.
        idfMap.set(token, Math.log((docCount + 1) / (df + 1)) + 1);
    }
    return idfMap;
};

const getIdf = (term, idfMap) => {
    if (!idfMap || idfMap.size === 0) return 1.0;
    return idfMap.get(term) ?? 1.35; // Slightly boost unseen terms
};

/**
 * Stage 4: IDF-weighted cosine similarity between two weighted term maps (0..1).
 */
const computeWeightedCosineSimilarity = (vecA, vecB, idfMap = null) => {
    if (vecA.size === 0 || vecB.size === 0) return 0;

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (const [term, wA] of vecA.entries()) {
        const weightedA = wA * getIdf(term, idfMap);
        normA += weightedA * weightedA;
        if (vecB.has(term)) {
            const weightedB = vecB.get(term) * getIdf(term, idfMap);
            dot += weightedA * weightedB;
        }
    }

    for (const [term, wB] of vecB.entries()) {
        const weightedB = wB * getIdf(term, idfMap);
        normB += weightedB * weightedB;
    }

    if (normA === 0 || normB === 0) return 0;
    return Math.min(1, dot / (Math.sqrt(normA) * Math.sqrt(normB)));
};

/**
 * Parse an uploaded or auto-fetched experiment README into stored metadata.
 */
const parseReadmeContent = (rawMarkdown, fileName = "README.md") => {
    const content = String(rawMarkdown || "").trim().slice(0, MAX_README_CHARS);
    if (!content) {
        return {
            readmeContent: "",
            readmeFileName: "",
            readmeHeadings: [],
            readmeTokens: []
        };
    }

    const sections = extractSections(content);
    const weighted = extractWeightedTerms(sections);
    const topTokens = [...weighted.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, MAX_TOKENS)
        .map(([token]) => token);

    return {
        readmeContent: content,
        readmeFileName: String(fileName || "README.md").trim().slice(0, 120),
        readmeHeadings: sections.headings,
        readmeTokens: topTokens
    };
};

/**
 * Stage 5: Structured README-vs-README similarity analysis (0..100).
 * Combines:
 * - Title & Aim overlap (30 pts)
 * - Heading overlap (20 pts)
 * - IDF-weighted TF-IDF cosine similarity across body/code/headings (35 pts)
 * - Technical bigram phrase overlap (15 pts)
 */
const computeReadmeSimilarity = (reference, candidateMarkdown, { idfMap = null } = {}) => {
    const candidateRaw = String(candidateMarkdown || "").trim().slice(0, MAX_README_CHARS);
    if (!candidateRaw) {
        return { score: 0, breakdown: { titleAim: 0, headings: 0, tfidf: 0, bigrams: 0 } };
    }

    const refRaw = String(reference?.readmeContent || "").trim();
    const refSections = refRaw
        ? extractSections(refRaw)
        : {
              title: "",
              headings: Array.isArray(reference?.readmeHeadings) ? reference.readmeHeadings : [],
              aim: "",
              body: Array.isArray(reference?.readmeTokens) ? reference.readmeTokens.join(" ") : "",
              code: ""
          };

    if (
        !refSections.title &&
        refSections.headings.length === 0 &&
        !refSections.aim &&
        !refSections.body &&
        !refSections.code
    ) {
        return { score: 0, breakdown: { titleAim: 0, headings: 0, tfidf: 0, bigrams: 0 } };
    }

    const candSections = extractSections(candidateRaw);
    const refWeights = extractWeightedTerms(refSections);
    const candWeights = extractWeightedTerms(candSections);

    // 1. Title & Aim similarity (0..30 pts)
    const refTitleAimTokens = new Set(
        tokenizeClean(`${refSections.title} ${refSections.aim} ${reference?.experimentTitle || ""}`)
    );
    const candTitleAimTokens = new Set(
        tokenizeClean(`${candSections.title} ${candSections.aim} ${candSections.headings.join(" ")}`)
    );
    let titleAimRatio = 0;
    if (refTitleAimTokens.size > 0) {
        let weightedHit = 0;
        let weightedTotal = 0;
        for (const t of refTitleAimTokens) {
            const w = getIdf(t, idfMap);
            weightedTotal += w;
            if (candTitleAimTokens.has(t)) {
                weightedHit += w;
            } else if (candWeights.has(t)) {
                weightedHit += w * 0.5;
            }
        }
        titleAimRatio = weightedTotal > 0 ? Math.min(1, weightedHit / weightedTotal) : 0;
    }

    // 2. Heading overlap (0..20 pts)
    let headingRatio = 0;
    if (refSections.headings.length > 0 && candSections.headings.length > 0) {
        const candHeadingSet = new Set(candSections.headings);
        let hits = 0;
        for (const rh of refSections.headings) {
            if (candHeadingSet.has(rh)) {
                hits += 1;
                continue;
            }
            const rhTokens = tokenizeClean(rh);
            if (rhTokens.length === 0) continue;
            const matched = rhTokens.filter((t) => candWeights.has(t)).length;
            if (matched / rhTokens.length >= 0.6) hits += 0.65;
        }
        headingRatio = Math.min(1, hits / refSections.headings.length);
    }

    // 3. TF-IDF cosine similarity (0..35 pts)
    const tfidfRatio = computeWeightedCosineSimilarity(refWeights, candWeights, idfMap);

    // 4. Technical bigram phrase overlap (0..15 pts)
    let bigramRatio = 0;
    if (refRaw) {
        const refBigrams = extractBigrams(`${refSections.title} ${refSections.aim} ${refSections.headings.join(" ")} ${refSections.body}`);
        const candBigrams = extractBigrams(candidateRaw);
        if (refBigrams.size > 0 && candBigrams.size > 0) {
            let hits = 0;
            for (const bg of refBigrams) {
                if (candBigrams.has(bg)) hits++;
            }
            bigramRatio = Math.min(1, hits / Math.min(refBigrams.size, 20));
        }
    }

    const titleAimPts = titleAimRatio * 30;
    const headingPts = headingRatio * 20;
    const tfidfPts = tfidfRatio * 35;
    const bigramPts = bigramRatio * 15;

    const total = Math.round(titleAimPts + headingPts + tfidfPts + bigramPts);

    return {
        score: Math.min(100, total),
        breakdown: {
            titleAim: Math.round(titleAimPts),
            headings: Math.round(headingPts),
            tfidf: Math.round(tfidfPts),
            bigrams: Math.round(bigramPts)
        }
    };
};

module.exports = {
    parseReadmeContent,
    extractSections,
    extractWeightedTerms,
    buildSubjectIdf,
    computeWeightedCosineSimilarity,
    computeReadmeSimilarity,
    extractHeadings,
    extractTopTokens,
    MAX_README_CHARS
};
