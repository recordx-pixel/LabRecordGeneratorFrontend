/**
 * RecordX Matching & README Analysis Pipeline Test Suite
 *
 * Pipeline stages:
 *   Stage 1: Exact repository name match (primary `repositoryName` + `exactRepoNames` aliases)
 *   Stage 2: Exact collapsed slug & multiple exact whole-word repo name match (`isRepo`)
 *   Stage 3: Exact & slug-normalized file path match inside matching repo (`isFile`)
 *   Stage 4: Subject-wide IDF-weighted TF-IDF README similarity fallback (stored reference README)
 *
 * Run with: node server/tests/pipeline.test.js
 */
const assert = require("assert");

const {
    parseReadmeContent,
    extractSections,
    buildSubjectIdf,
    computeReadmeSimilarity
} = require("../src/services/readmeParser");

const {
    resolveExperimentTarget,
    splitExactWords,
    matchExperimentsWithRepositories,
    matchExperimentsWithRepositoriesWithReadme
} = require("../src/services/recordService");

const Experiment = require("../src/models/Experiment");
const Student = require("../src/models/Student");
const githubService = require("../src/services/githubService");

const BOILERPLATE =
    "Saveetha Engineering College 19CS404 DBMS MySQL SQL database table query output result";

async function runTest(name, fn) {
    await fn();
    console.log(`PASS  ${name}`);
}

const mockRes = () => ({
    statusCode: 200,
    body: null,
    status(c) {
        this.statusCode = c;
        return this;
    },
    json(d) {
        this.body = d;
        return this;
    }
});

async function main() {
    let passed = 0;

    // 1. splitExactWords handles hyphens, underscores, dots, and camelCase
    await runTest("splitExactWords handles separators and camelCase", () => {
        assert.deepStrictEqual(
            splitExactWords("19CS404-DBMS_SubqueriesViews.git"),
            ["19", "cs", "404", "dbms", "subqueries", "views"]
        );
        passed++;
    });

    // 2. resolveExperimentTarget respects explicit flags and infers legacy URLs
    await runTest("resolveExperimentTarget handles explicit and legacy experiments", () => {
        assert.deepStrictEqual(
            resolveExperimentTarget({
                isRepo: true,
                isFile: false,
                githubUrl: "https://github.com/u/repo"
            }),
            { isFile: false, isRepo: true, filePath: "" }
        );
        assert.deepStrictEqual(
            resolveExperimentTarget({
                githubUrl:
                    "https://github.com/abinaya-g/19CS404-DBMS-Lab-Manual/blob/main/Experiment5_Subqueries_Views/README.md"
            }),
            {
                isFile: true,
                isRepo: false,
                filePath: "Experiment5_Subqueries_Views/README.md"
            }
        );
        passed++;
    });

    // 3. README section extraction & parsing
    await runTest("parseReadmeContent extracts title, aim, headings, and top tokens", () => {
        const md = [
            "# Dijkstra Shortest Path",
            "## Aim",
            "Implement priority queue relaxation for weighted directed graphs.",
            "## Code",
            "```python",
            "def dijkstra(graph, start): pass",
            "```"
        ].join("\n");

        const sections = extractSections(md);
        assert.strictEqual(sections.title, "dijkstra shortest path");
        assert.ok(sections.aim.includes("priority queue"));
        assert.ok(sections.code.includes("def dijkstra"));

        const parsed = parseReadmeContent(md, "dijkstra.md");
        assert.strictEqual(parsed.readmeFileName, "dijkstra.md");
        assert.ok(parsed.readmeHeadings.includes("dijkstra shortest path"));
        assert.ok(parsed.readmeTokens.includes("dijkstra"));
        assert.ok(parsed.readmeTokens.includes("priority"));
        passed++;
    });

    // 4. TF-IDF disambiguates experiments sharing heavy boilerplate
    await runTest("IDF-weighted README similarity separates experiments sharing boilerplate", () => {
        const expTriggers = {
            experimentNumber: 6,
            experimentTitle: "Triggers and Cursors",
            ...parseReadmeContent(
                `# Triggers and Cursors\n## Aim\nWrite PL/SQL triggers and explicit cursors for salary audit.\n\`\`\`sql\nCREATE TRIGGER salary_audit AFTER UPDATE ON employee;\n\`\`\`\n${BOILERPLATE}`,
                "README.md"
            )
        };
        const expNorm = {
            experimentNumber: 7,
            experimentTitle: "Normalization and BCNF",
            ...parseReadmeContent(
                `# Normalization and BCNF\n## Aim\nDecompose functional dependencies into 1NF, 2NF, 3NF, and BCNF with lossless join.\n${BOILERPLATE}`,
                "README.md"
            )
        };

        const idfMap = buildSubjectIdf([expTriggers, expNorm]);
        const same = computeReadmeSimilarity(
            expTriggers,
            `# PL/SQL Triggers & Cursors\n## Objective\nAFTER UPDATE trigger and explicit cursor for salary audit.\n\`\`\`sql\nCREATE TRIGGER trg_audit;\n\`\`\`\n${BOILERPLATE}`,
            { idfMap }
        );
        const cross = computeReadmeSimilarity(
            expNorm,
            `# PL/SQL Triggers & Cursors\n## Objective\nAFTER UPDATE trigger and explicit cursor for salary audit.\n${BOILERPLATE}`,
            { idfMap }
        );
        const unrelated = computeReadmeSimilarity(
            expTriggers,
            "# Weather App\nReact frontend fetching forecasts from OpenWeather API.",
            { idfMap }
        );

        assert.ok(same.score >= 50, `Expected same >= 50, got ${same.score}`);
        assert.ok(same.score - cross.score >= 25, `Expected margin >= 25: same=${same.score}, cross=${cross.score}`);
        assert.ok(unrelated.score < 22, `Expected unrelated < 22, got ${unrelated.score}`);
        passed++;
    });

    // 5. Stage 1: Exact repo name + exactRepoNames aliases
    await runTest("Stage 1 matches primary repositoryName and exactRepoNames aliases", () => {
        const res = matchExperimentsWithRepositories(
            [
                {
                    experimentNumber: 1,
                    experimentTitle: "ER Diagram",
                    repositoryName: "19CS404-Exp1",
                    exactRepoNames: ["dbms-er-diagram", "er-model"],
                    isRepo: true,
                    isFile: false
                }
            ],
            [
                { name: "dbms-er-diagram", htmlUrl: "https://github.com/s/dbms-er-diagram" },
                { name: "unrelated-repo", htmlUrl: "https://github.com/s/unrelated-repo" }
            ]
        );
        assert.strictEqual(res[0].matched, true);
        assert.strictEqual(res[0].matchedBy, "repositoryName");
        assert.strictEqual(res[0].matchScore, 100);
        assert.strictEqual(res[0].githubUrl, "https://github.com/s/dbms-er-diagram");
        passed++;
    });

    // 6. Full 4-stage pipeline end-to-end
    await runTest("4-stage pipeline resolves exact, slug, exactRepoWords, isFile, and README matches", async () => {
        const expTriggersReadme = parseReadmeContent(
            `# Triggers and Cursors\n## Aim\nPL/SQL triggers and explicit cursors for salary audit.\n${BOILERPLATE}`,
            "README.md"
        );
        const experiments = [
            { experimentNumber: 1, experimentTitle: "Exact", repositoryName: "exp-01-exact", isRepo: true, isFile: false },
            { experimentNumber: 2, experimentTitle: "Slug", repositoryName: "19CS404-DBMS-ER", isRepo: true, isFile: false },
            { experimentNumber: 3, experimentTitle: "Words", repositoryName: "19CS404-DBMS-Subqueries-Views", isRepo: true, isFile: false },
            { experimentNumber: 4, experimentTitle: "No Readme Miss", repositoryName: "expected-alpha-beta", isRepo: true, isFile: false },
            { experimentNumber: 5, experimentTitle: "Joins", repositoryName: "19CS404-DBMS-Lab", isRepo: false, isFile: true, filePath: "Experiment5_Joins/README.md" },
            { experimentNumber: 6, experimentTitle: "Triggers and Cursors", repositoryName: "exp-06-triggers", isRepo: true, isFile: false, ...expTriggersReadme }
        ];

        const repos = [
            { name: "exp-01-exact", htmlUrl: "https://github.com/s/exp-01-exact", updatedAt: "2026-12-01T00:00:00Z" },
            { name: "19cs404_dbms_er", htmlUrl: "https://github.com/s/19cs404_dbms_er", updatedAt: "2026-12-02T00:00:00Z" },
            { name: "dbms-subqueries-views-lab", htmlUrl: "https://github.com/s/dbms-subqueries-views-lab", updatedAt: "2026-12-03T00:00:00Z" },
            { name: "19cs404-dbms-lab", htmlUrl: "https://github.com/s/19cs404-dbms-lab", updatedAt: "2026-12-04T00:00:00Z" },
            { name: "renamed-audit-project", htmlUrl: "https://github.com/s/renamed-audit-project", updatedAt: "2026-12-05T00:00:00Z" },
            { name: "weather-app", htmlUrl: "https://github.com/s/weather-app", updatedAt: "2026-12-06T00:00:00Z" }
        ];

        const results = await matchExperimentsWithRepositoriesWithReadme(experiments, repos, {
            getMarkdownFiles: async (repo) =>
                repo.name === "19cs404-dbms-lab"
                    ? [
                          {
                              path: "experiment5_joins/readme.md",
                              fileName: "readme.md",
                              htmlUrl: "https://github.com/s/19cs404-dbms-lab/blob/main/experiment5_joins/readme.md"
                          }
                      ]
                    : [],
            getReadme: async (repo) =>
                repo.name === "renamed-audit-project"
                    ? `# Triggers and Cursors\n## Aim\nImplement PL/SQL triggers and explicit cursors for salary audit.\n${BOILERPLATE}`
                    : "# Weather App\nDaily temperature forecast dashboard."
        });

        assert.strictEqual(results[0].matchedBy, "repositoryName");
        assert.strictEqual(results[1].matchedBy, "repoSlug");
        assert.strictEqual(results[2].matchedBy, "exactRepoWords");
        assert.strictEqual(results[3].matched, false);
        assert.strictEqual(results[4].matchedBy, "markdownFile");
        assert.strictEqual(results[4].matchedFilePath, "experiment5_joins/readme.md");
        assert.strictEqual(results[5].matchedBy, "readme");
        assert.strictEqual(results[5].githubUrl, "https://github.com/s/renamed-audit-project");
        passed++;
    });

    // 7. Experiment controller: auto-fetch README, exactRepoNames normalization, and missing fallback
    await runTest("experimentController normalizes exactRepoNames and handles missing README", async () => {
        const origGetRepoReadme = githubService.getRepositoryReadme;
        const origGetRaw = githubService.getRawMarkdownFile;
        const origCreate = Experiment.create;

        let saved = null;
        githubService.getRepositoryReadme = async () => "";
        githubService.getRawMarkdownFile = async () => "# Exp 5\n## Aim\nSQL Subqueries.";
        Experiment.create = async (doc) => {
            saved = doc;
            return { _id: "exp-1", ...doc };
        };

        try {
            const { createExperiment } = require("../src/controllers/experimentController");

            // Missing README on repo root
            const r1 = mockRes();
            await createExperiment(
                {
                    params: { subjectId: "sub1" },
                    body: {
                        experimentNumber: 1,
                        experimentTitle: "ER Diagram",
                        githubUrl: "https://github.com/faculty/dbms-exp1",
                        isRepo: true,
                        isFile: false,
                        exactRepoNames: ["dbms-exp1", "er-diagram.git", "ER-DIAGRAM"]
                    }
                },
                r1
            );
            assert.strictEqual(r1.statusCode, 201);
            assert.strictEqual(r1.body.needsManualReadme, true);
            assert.deepStrictEqual(saved.exactRepoNames, ["er-diagram"]);

            // Auto-fetch README on /blob/ file URL
            const r2 = mockRes();
            await createExperiment(
                {
                    params: { subjectId: "sub1" },
                    body: {
                        experimentNumber: 5,
                        experimentTitle: "Subqueries",
                        githubUrl: "https://github.com/faculty/dbms-lab/blob/main/Exp5/README.md",
                        isRepo: false,
                        isFile: true
                    }
                },
                r2
            );
            assert.strictEqual(r2.statusCode, 201);
            assert.strictEqual(r2.body.readmeSource, "github");
            assert.strictEqual(r2.body.needsManualReadme, false);
            assert.strictEqual(saved.filePath, "Exp5/README.md");
        } finally {
            githubService.getRepositoryReadme = origGetRepoReadme;
            githubService.getRawMarkdownFile = origGetRaw;
            Experiment.create = origCreate;
        }
        passed++;
    });

    // 8. Fork deduplication for shared multi-.md repos
    await runTest("forkGitHubRepositories deduplicates shared source repos", async () => {
        const origFork = githubService.forkRepository;
        const origClear = githubService.clearUserRepositoryCache;
        const origDecrypt = githubService.decryptToken;
        const origFindById = Student.findById;

        let forkCalls = 0;
        githubService.forkRepository = async (_owner, repo) => {
            forkCalls++;
            return {
                name: repo,
                fullName: `student/${repo}`,
                htmlUrl: `https://github.com/student/${repo}`,
                defaultBranch: "main"
            };
        };
        githubService.clearUserRepositoryCache = () => {};
        githubService.decryptToken = () => "mock-token";
        Student.findById = () => ({
            select: async () => ({
                githubAccounts: [
                    { githubId: "99", username: "student", isPrimary: true, accessToken: "enc" }
                ]
            })
        });

        try {
            const { forkGitHubRepositories } = require("../src/controllers/githubController");
            const res = mockRes();
            await forkGitHubRepositories(
                {
                    student: { studentId: "st1" },
                    body: {
                        items: [
                            {
                                experimentNumber: 1,
                                templateGithubUrl: "https://github.com/abinaya-g/19CS404-DBMS-Lab-Manual/blob/main/Exp1/README.md",
                                isFile: true,
                                filePath: "Exp1/README.md"
                            },
                            {
                                experimentNumber: 2,
                                templateGithubUrl: "https://github.com/abinaya-g/19CS404-DBMS-Lab-Manual/blob/main/Exp2/README.md",
                                isFile: true,
                                filePath: "Exp2/README.md"
                            }
                        ]
                    }
                },
                res
            );
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(forkCalls, 1);
            assert.strictEqual(res.body.forkedCount, 2);
            assert.strictEqual(
                res.body.results[0].forkedUrl,
                "https://github.com/student/19CS404-DBMS-Lab-Manual/blob/main/Exp1/README.md"
            );
            assert.strictEqual(
                res.body.results[1].forkedUrl,
                "https://github.com/student/19CS404-DBMS-Lab-Manual/blob/main/Exp2/README.md"
            );
        } finally {
            githubService.forkRepository = origFork;
            githubService.clearUserRepositoryCache = origClear;
            githubService.decryptToken = origDecrypt;
            Student.findById = origFindById;
        }
        passed++;
    });

    console.log(`\nALL ${passed} PIPELINE TESTS PASSED`);
}

main().catch((err) => {
    console.error("TEST FAILED:", err);
    process.exit(1);
});
