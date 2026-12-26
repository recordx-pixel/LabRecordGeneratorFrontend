const assert = require("assert");
const Subject = require("../../src/models/Subject");
const Experiment = require("../../src/models/Experiment");
const githubService = require("../../src/services/githubService");
const { getSubjects, createSubject, updateSubject } = require("../../src/controllers/subjectController");

const mockRes = () => ({
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(d) { this.body = d; return this; }
});

async function run() {
    let passed = 0;
    const origSubjectCreate = Subject.create;
    const origSubjectFind = Subject.find;
    const origExpCreate = Experiment.create;
    const origExpUpdate = Experiment.findByIdAndUpdate;
    const origRepoReadme = githubService.getRepositoryReadme;
    const origRawFile = githubService.getRawMarkdownFile;

    const subjectsDb = [];
    const experimentsDb = [];

    Subject.create = async (doc) => {
        const s = { _id: `sub-${subjectsDb.length + 1}`, ...doc };
        subjectsDb.push(s);
        return s;
    };
    Subject.find = () => ({ sort: async () => [...subjectsDb] });
    Experiment.create = async (doc) => {
        const e = { _id: `exp-${experimentsDb.length + 1}`, ...doc };
        experimentsDb.push(e);
        return e;
    };
    Experiment.findByIdAndUpdate = async (id, update) => {
        const idx = experimentsDb.findIndex((e) => e._id === id);
        if (idx === -1) return null;
        experimentsDb[idx] = { ...experimentsDb[idx], ...update };
        return experimentsDb[idx];
    };
    githubService.getRepositoryReadme = async () => "";
    githubService.getRawMarkdownFile = async () => "# Exp 5\n## Aim\nWrite SQL subqueries and views.";

    // Reload experimentController so it binds to the mocked githubService functions.
    const expCtrlPath = require.resolve("../../src/controllers/experimentController");
    delete require.cache[expCtrlPath];
    const {
        createExperiment,
        updateExperiment,
        fetchExperimentReadme
    } = require("../../src/controllers/experimentController");

    try {
        // 1. Create & list subjects
        const rSub = mockRes();
        await createSubject({ body: { subjectCode: "19CS404", subjectName: "DBMS" } }, rSub);
        assert.strictEqual(rSub.statusCode, 201);
        const rList = mockRes();
        await getSubjects({}, rList);
        assert.strictEqual(rList.body.subjects.length, 1);
        passed++;
        console.log("PASS [integration/subjectExperiment] creates and lists subjects");

        // 2. Reject missing fields on subject update
        const rBad = mockRes();
        await updateSubject({ params: { subjectId: "sub-1" }, body: {} }, rBad);
        assert.strictEqual(rBad.statusCode, 400);
        passed++;
        console.log("PASS [integration/subjectExperiment] rejects empty subject update");

        // 3. Create isRepo experiment with exactRepoNames & missing README prompt
        const rExp1 = mockRes();
        await createExperiment(
            {
                params: { subjectId: rSub.body.subject._id },
                body: {
                    experimentNumber: 1,
                    experimentTitle: "ER Diagram",
                    githubUrl: "https://github.com/faculty/19CS404-Exp1",
                    isRepo: true,
                    isFile: false,
                    exactRepoNames: ["dbms-er", "19CS404-Exp1", "er-model.git"]
                }
            },
            rExp1
        );
        assert.strictEqual(rExp1.statusCode, 201);
        assert.strictEqual(rExp1.body.needsManualReadme, true);
        assert.deepStrictEqual(rExp1.body.experiment.exactRepoNames, ["dbms-er", "er-model"]);
        passed++;
        console.log("PASS [integration/subjectExperiment] creates isRepo experiment with aliases & flags missing README");

        // 4. Create isFile experiment with auto-fetched README
        const rExp2 = mockRes();
        await createExperiment(
            {
                params: { subjectId: rSub.body.subject._id },
                body: {
                    experimentNumber: 5,
                    experimentTitle: "Subqueries and Views",
                    githubUrl: "https://github.com/faculty/dbms-lab/blob/main/Exp5/README.md",
                    isRepo: false,
                    isFile: true
                }
            },
            rExp2
        );
        assert.strictEqual(rExp2.statusCode, 201);
        assert.strictEqual(rExp2.body.readmeSource, "github");
        assert.strictEqual(rExp2.body.needsManualReadme, false);
        assert.strictEqual(rExp2.body.experiment.filePath, "Exp5/README.md");
        passed++;
        console.log("PASS [integration/subjectExperiment] creates isFile experiment with auto-fetched README");

        // 5. Update experiment with manual README upload
        const rUpd = mockRes();
        await updateExperiment(
            {
                params: { experimentId: rExp1.body.experiment._id },
                body: {
                    experimentNumber: 1,
                    experimentTitle: "ER Diagram Updated",
                    githubUrl: "https://github.com/faculty/19CS404-Exp1",
                    isRepo: true,
                    isFile: false,
                    readmeContent: "# ER Diagram\n## Aim\nDesign entity relationship model.",
                    readmeFileName: "er.md"
                }
            },
            rUpd
        );
        assert.strictEqual(rUpd.body.readmeSource, "manual");
        assert.strictEqual(rUpd.body.needsManualReadme, false);
        passed++;
        console.log("PASS [integration/subjectExperiment] updates experiment with manual README");

        // 6. fetchExperimentReadme endpoint returns found: true/false accurately
        const rFetch = mockRes();
        await fetchExperimentReadme(
            { body: { githubUrl: "https://github.com/faculty/dbms-lab/blob/main/Exp5/README.md", isFile: true } },
            rFetch
        );
        assert.strictEqual(rFetch.body.found, true);
        assert.ok(rFetch.body.charCount > 0);
        passed++;
        console.log("PASS [integration/subjectExperiment] fetchExperimentReadme returns parsed README");

        // 7. Admin README fetch passes process.env.GITHUB_TOKEN (trimmed) into githubService
        const AdminGitHub = require("../../src/models/AdminGitHub");
        const origAdminFindOne = AdminGitHub.findOne;
        AdminGitHub.findOne = () => ({ select: async () => null });

        const prevEnvToken = process.env.GITHUB_TOKEN;
        let receivedToken = null;
        process.env.GITHUB_TOKEN = "  ghp_mockRenderToken12345  ";
        githubService.getRepositoryReadme = async (_owner, _repo, opts) => {
            receivedToken = opts?.accessToken || null;
            return "# Module 1\n## Aim\nLoaded using GITHUB_TOKEN.";
        };
        delete require.cache[expCtrlPath];
        const { fetchExperimentReadme: fetchWithEnvToken } = require("../../src/controllers/experimentController");
        try {
            const rEnv = mockRes();
            await fetchWithEnvToken(
                {
                    user: { role: "admin", username: "admin" },
                    body: { githubUrl: "https://github.com/Silambarasi63/Module1", isRepo: true }
                },
                rEnv
            );
            assert.strictEqual(rEnv.statusCode, 200);
            assert.strictEqual(rEnv.body.found, true);
            assert.strictEqual(receivedToken, "ghp_mockRenderToken12345");
            passed++;
            console.log("PASS [integration/subjectExperiment] admin fetch uses trimmed process.env.GITHUB_TOKEN");
        } finally {
            AdminGitHub.findOne = origAdminFindOne;
            if (prevEnvToken === undefined) delete process.env.GITHUB_TOKEN;
            else process.env.GITHUB_TOKEN = prevEnvToken;
        }
    } finally {
        Subject.create = origSubjectCreate;
        Subject.find = origSubjectFind;
        Experiment.create = origExpCreate;
        Experiment.findByIdAndUpdate = origExpUpdate;
        githubService.getRepositoryReadme = origRepoReadme;
        githubService.getRawMarkdownFile = origRawFile;
    }

    console.log(`INTEGRATION subjectExperiment: ${passed} passed`);
}

if (require.main === module) {
    run().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = run;
