const assert = require("assert");
const {
    parseReadmeContent,
    extractSections,
    extractWeightedTerms,
    buildSubjectIdf,
    computeWeightedCosineSimilarity,
    computeReadmeSimilarity,
    MAX_README_CHARS
} = require("../../src/services/readmeParser");

async function run() {
    let passed = 0;
    const ok = (name, fn) => {
        fn();
        passed++;
        console.log(`PASS [unit/readmeParser] ${name}`);
    };

    ok("extractSections separates title, aim, headings, code, and body", () => {
        const md = [
            "# Binary Search Tree",
            "## Objective",
            "Implement recursive insertion and deletion.",
            "## Implementation",
            "```c",
            "struct Node* insert(struct Node* root, int key);",
            "```",
            "Time complexity is O(log n) average case."
        ].join("\n");
        const s = extractSections(md);
        assert.strictEqual(s.title, "binary search tree");
        assert.ok(s.aim.includes("recursive insertion"));
        assert.ok(s.code.includes("struct Node* insert"));
        assert.ok(s.body.includes("Time complexity"));
        assert.ok(s.headings.includes("objective"));
    });

    ok("extractWeightedTerms prioritizes title and aim over body", () => {
        const s = extractSections("# Dijkstra Algorithm\n## Aim\nShortest path.\n## Details\nGeneral prose.");
        const w = extractWeightedTerms(s);
        assert.ok(w.get("dijkstra") > w.get("general"));
        assert.ok(w.get("shortest") > w.get("prose"));
    });

    ok("parseReadmeContent truncates huge READMEs and returns empty on blank input", () => {
        assert.deepStrictEqual(parseReadmeContent("   "), {
            readmeContent: "",
            readmeFileName: "",
            readmeHeadings: [],
            readmeTokens: []
        });
        const huge = "# Title\n" + "algorithm ".repeat(2000);
        const parsed = parseReadmeContent(huge, "huge.md");
        assert.ok(parsed.readmeContent.length <= MAX_README_CHARS);
        assert.strictEqual(parsed.readmeFileName, "huge.md");
    });

    ok("buildSubjectIdf down-weights shared boilerplate terms", () => {
        const a = parseReadmeContent("# Triggers\nSQL DBMS trigger cursor audit");
        const b = parseReadmeContent("# Normalization\nSQL DBMS dependency bcnf decomposition");
        const idf = buildSubjectIdf([a, b]);
        assert.ok(idf.get("trigger") > idf.get("sql"));
        assert.ok(idf.get("bcnf") > idf.get("dbms"));
    });

    ok("computeWeightedCosineSimilarity returns 0 for disjoint and ~1 for identical maps", () => {
        const v1 = new Map([["trigger", 3], ["cursor", 2]]);
        const v2 = new Map([["react", 3], ["weather", 2]]);
        assert.strictEqual(computeWeightedCosineSimilarity(v1, v2), 0);
        assert.ok(computeWeightedCosineSimilarity(v1, v1) > 0.99);
    });

    ok("computeReadmeSimilarity scores matching README high and unrelated README low", () => {
        const ref = parseReadmeContent("# Graph BFS\n## Aim\nBreadth first search using queue.");
        const match = computeReadmeSimilarity(ref, "# BFS Traversal\n## Aim\nBreadth first search with queue.");
        const miss = computeReadmeSimilarity(ref, "# Calculator\nSimple arithmetic GUI app.");
        assert.ok(match.score > miss.score + 30);
        assert.ok(miss.score < 20);
    });

    console.log(`UNIT readmeParser: ${passed} passed`);
}

if (require.main === module) {
    run().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = run;
