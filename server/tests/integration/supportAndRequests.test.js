const assert = require("assert");
const BugReport = require("../../src/models/BugReport");
const SubjectRequest = require("../../src/models/SubjectRequest");
const { submitBugReport } = require("../../src/controllers/supportController");
const { createSubjectRequest } = require("../../src/controllers/subjectRequestController");

const mockRes = () => ({
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(d) { this.body = d; return this; }
});

async function run() {
    let passed = 0;
    const origBugCreate = BugReport.create;
    const origReqCreate = SubjectRequest.create;

    BugReport.create = async (doc) => ({ _id: "b1", status: "open", ...doc });
    SubjectRequest.create = async (doc) => ({ _id: "r1", status: "pending", ...doc });

    try {
        const bBad = mockRes();
        await submitBugReport({ headers: {}, body: { title: "No", description: "Too short" } }, bBad);
        assert.strictEqual(bBad.statusCode, 400);

        const bOk = mockRes();
        await submitBugReport(
            {
                headers: { "user-agent": "RecordX-Test" },
                body: {
                    title: "Mobile dropdown clip",
                    description: "Dropdown options were clipped inside the panel container.",
                    category: "UI / Layout",
                    reporterEmail: "student@college.edu"
                }
            },
            bOk
        );
        assert.strictEqual(bOk.statusCode, 201);
        passed++;
        console.log("PASS [integration/supportAndRequests] bug report validation and creation");

        const srBad = mockRes();
        await createSubjectRequest(
            {
                student: { studentId: "st1" },
                body: {
                    subjectCode: "19CS501",
                    subjectName: "Compiler Design",
                    experiments: [{ experimentNumber: 1, experimentTitle: "Lexer", githubUrl: "https://example.com/a/b" }]
                }
            },
            srBad
        );
        assert.strictEqual(srBad.statusCode, 400);

        const srOk = mockRes();
        await createSubjectRequest(
            {
                student: { studentId: "st1" },
                body: {
                    subjectCode: "19CS501",
                    subjectName: "Compiler Design",
                    experiments: [
                        { experimentNumber: 1, experimentTitle: "Lexer", githubUrl: "https://github.com/user/lexer" }
                    ]
                }
            },
            srOk
        );
        assert.strictEqual(srOk.statusCode, 201);
        passed++;
        console.log("PASS [integration/supportAndRequests] subject request validation and creation");
    } finally {
        BugReport.create = origBugCreate;
        SubjectRequest.create = origReqCreate;
    }

    console.log(`INTEGRATION supportAndRequests: ${passed} passed`);
}

if (require.main === module) {
    run().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = run;
