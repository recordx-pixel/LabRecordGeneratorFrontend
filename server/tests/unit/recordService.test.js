const assert = require("assert");
const { parseReadmeContent } = require("../../src/services/readmeParser");
const {
    splitExactWords,
    resolveExperimentTarget,
    matchExperimentsWithRepositories,
    matchExperimentsWithRepositoriesWithReadme
} = require("../../src/services/recordService");

async function run() {
    let passed = 0;
    const ok = async (name, fn) => {
        await fn();
        passed++;
        console.log(`PASS [unit/recordService] ${name}`);
    };

    await ok("splitExactWords splits separators, digits, and camelCase", () => {
        assert.deepStrictEqual(
            splitExactWords("19CS404_SubqueriesViews-Lab.git"),
            ["19", "cs", "404", "subqueries", "views", "lab"]
        );
    });

    await ok("resolveExperimentTarget handles explicit flags and legacy URLs", () => {
        assert.deepStrictEqual(
            resolveExperimentTarget({ isRepo: true, isFile: false, githubUrl: "https://github.com/u/r" }),
            { isFile: false, isRepo: true, filePath: "" }
        );
        assert.deepStrictEqual(
            resolveExperimentTarget({ githubUrl: "https://github.com/u/r/blob/main/Exp1/README.md" }),
            { isFile: true, isRepo: false, filePath: "Exp1/README.md" }
        );
    });

    await ok("exact repositoryName and exactRepoNames aliases match with score 100", () => {
        const res = matchExperimentsWithRepositories(
            [{ experimentNumber: 1, experimentTitle: "T", repositoryName: "primary", exactRepoNames: ["alt-name"], isRepo: true }],
            [{ name: "alt-name", htmlUrl: "https://github.com/s/alt-name" }]
        );
        assert.strictEqual(res[0].matchedBy, "repositoryName");
        assert.strictEqual(res[0].matchScore, 100);
    });

    await ok("collapsed slug and exactRepoWords match accurately", () => {
        const res = matchExperimentsWithRepositories(
            [
                { experimentNumber: 1, experimentTitle: "ER", repositoryName: "19CS404-ER-Diagram", isRepo: true },
                { experimentNumber: 2, experimentTitle: "Views", repositoryName: "19CS404-DBMS-Subqueries-Views", isRepo: true }
            ],
            [
                { name: "19cs404_er_diagram", htmlUrl: "https://github.com/s/19cs404_er_diagram" },
                { name: "dbms-subqueries-views-exp", htmlUrl: "https://github.com/s/dbms-subqueries-views-exp" }
            ]
        );
        assert.strictEqual(res[0].matchedBy, "repoSlug");
        assert.strictEqual(res[1].matchedBy, "exactRepoWords");
    });

    await ok("isFile matches exact/normalized .md blob path and README fallback works", async () => {
        const ref = parseReadmeContent("# Triggers\n## Aim\nPL/SQL triggers and explicit cursors for audit.");
        const res = await matchExperimentsWithRepositoriesWithReadme(
            [
                { experimentNumber: 5, experimentTitle: "Joins", repositoryName: "dbms-lab", isFile: true, filePath: "Exp5/README.md" },
                { experimentNumber: 6, experimentTitle: "Triggers", repositoryName: "exp-6", isRepo: true, ...ref }
            ],
            [
                { name: "dbms-lab", htmlUrl: "https://github.com/s/dbms-lab" },
                { name: "audit-repo", htmlUrl: "https://github.com/s/audit-repo" }
            ],
            {
                getMarkdownFiles: async () => [{ path: "exp5/readme.md", fileName: "readme.md", htmlUrl: "https://github.com/s/dbms-lab/blob/main/exp5/readme.md" }],
                getReadme: async (r) => r.name === "audit-repo" ? "# Triggers\n## Aim\nPL/SQL triggers and explicit cursors for audit." : ""
            }
        );
        assert.strictEqual(res[0].matchedBy, "markdownFile");
        assert.strictEqual(res[1].matchedBy, "readme");
    });

    console.log(`UNIT recordService: ${passed} passed`);
}

if (require.main === module) {
    run().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = run;
