/**
 * RecordX Whole-Application Step-by-Step Test Suite
 *
 * Covers:
 *   Step 1: Auth middleware (JWT missing / invalid / admin / student / student-or-admin)
 *   Step 2: Rate limiter (allows within quota, blocks with 429 over quota)
 *   Step 3: Subject CRUD validation & listing
 *   Step 4: Experiment URL validation (isRepo vs isFile, invalid URLs, exactRepoNames, README)
 *   Step 5: GitHub service security & fork guards (AES-256-GCM encryption + fork validation)
 *   Step 6: QR code generation & official Saveetha PDF buffer generation (%PDF-)
 *   Step 7: Bug report validation & creation
 *   Step 8: Subject request validation (required fields & GitHub URL check)
 *
 * Run with:
 *   node server/tests/app.test.js
 *   node server/tests/pipeline.test.js
 */
const assert = require("assert");
const jwt = require("jsonwebtoken");

// Configure isolated test secret (never touches real .env)
process.env.JWT_SECRET = "recordx-test-secret-key-do-not-use-in-prod";
process.env.GITHUB_TOKEN_ENCRYPTION_KEY = "recordx-test-enc-key-do-not-use-in-prod";

const {
    requireAdmin,
    requireStudent,
    requireStudentOrAdmin
} = require("../src/middleware/authMiddleware");
const { createRateLimiter } = require("../src/middleware/rateLimitMiddleware");
const Subject = require("../src/models/Subject");
const Experiment = require("../src/models/Experiment");
const BugReport = require("../src/models/BugReport");
const SubjectRequest = require("../src/models/SubjectRequest");
const githubService = require("../src/services/githubService");
const { generateRecordPdf } = require("../src/services/pdfService");
const { generateQrCodes } = require("../src/controllers/recordController");
const { getSubjects, createSubject, updateSubject } = require("../src/controllers/subjectController");
const { createExperiment } = require("../src/controllers/experimentController");
const { submitBugReport } = require("../src/controllers/supportController");
const { createSubjectRequest } = require("../src/controllers/subjectRequestController");

const mockRes = () => ({
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
        this.headers[k] = v;
    },
    status(c) {
        this.statusCode = c;
        return this;
    },
    json(d) {
        this.body = d;
        return this;
    }
});

let passed = 0;
async function test(step, name, fn) {
    await fn();
    passed++;
    console.log(`PASS  [Step ${step}] ${name}`);
}

async function main() {
    const adminToken = jwt.sign({ role: "admin", username: "admin" }, process.env.JWT_SECRET);
    const studentToken = jwt.sign(
        { role: "student", studentId: "507f1f77bcf86cd799439011", email: "s@college.edu" },
        process.env.JWT_SECRET
    );

    // -------------------------------------------------------------------------
    // STEP 1: Authentication & Authorization Middleware
    // -------------------------------------------------------------------------
    await test(1, "Rejects missing Authorization header with 401", () => {
        const res = mockRes();
        let nextCalled = false;
        requireAdmin({ headers: {} }, res, () => (nextCalled = true));
        assert.strictEqual(nextCalled, false);
        assert.strictEqual(res.statusCode, 401);
    });

    await test(1, "Rejects invalid JWT with 401", () => {
        const res = mockRes();
        let nextCalled = false;
        requireStudent({ headers: { authorization: "Bearer bad.token.here" } }, res, () => (nextCalled = true));
        assert.strictEqual(nextCalled, false);
        assert.strictEqual(res.statusCode, 401);
    });

    await test(1, "requireAdmin allows admin and blocks student (403)", () => {
        const resOk = mockRes();
        let okNext = false;
        requireAdmin({ headers: { authorization: `Bearer ${adminToken}` } }, resOk, () => (okNext = true));
        assert.strictEqual(okNext, true);

        const resBlock = mockRes();
        let blockNext = false;
        requireAdmin({ headers: { authorization: `Bearer ${studentToken}` } }, resBlock, () => (blockNext = true));
        assert.strictEqual(blockNext, false);
        assert.strictEqual(resBlock.statusCode, 403);
    });

    await test(1, "requireStudent allows student and blocks admin (403)", () => {
        const resOk = mockRes();
        let okNext = false;
        requireStudent({ headers: { authorization: `Bearer ${studentToken}` } }, resOk, () => (okNext = true));
        assert.strictEqual(okNext, true);

        const resBlock = mockRes();
        let blockNext = false;
        requireStudent({ headers: { authorization: `Bearer ${adminToken}` } }, resBlock, () => (blockNext = true));
        assert.strictEqual(blockNext, false);
        assert.strictEqual(resBlock.statusCode, 403);
    });

    await test(1, "requireStudentOrAdmin allows both student and admin tokens", () => {
        const reqA = { headers: { authorization: `Bearer ${adminToken}` } };
        const reqS = { headers: { authorization: `Bearer ${studentToken}` } };
        let aNext = false;
        let sNext = false;
        requireStudentOrAdmin(reqA, mockRes(), () => (aNext = true));
        requireStudentOrAdmin(reqS, mockRes(), () => (sNext = true));
        assert.strictEqual(aNext, true);
        assert.strictEqual(sNext, true);
        assert.strictEqual(reqA.user.role, "admin");
        assert.strictEqual(reqS.student.role, "student");
    });

    // -------------------------------------------------------------------------
    // STEP 2: Rate Limiter
    // -------------------------------------------------------------------------
    await test(2, "Rate limiter allows within limit and returns 429 when exceeded", () => {
        const limiter = createRateLimiter({
            name: "test-limiter",
            windowMs: 60 * 1000,
            max: 2,
            message: "Too many requests"
        });
        const req = { ip: "127.0.0.1", headers: {} };

        let n1 = false;
        let n2 = false;
        let n3 = false;
        const r3 = mockRes();

        limiter(req, mockRes(), () => (n1 = true));
        limiter(req, mockRes(), () => (n2 = true));
        limiter(req, r3, () => (n3 = true));

        assert.strictEqual(n1, true);
        assert.strictEqual(n2, true);
        assert.strictEqual(n3, false);
        assert.strictEqual(r3.statusCode, 429);
    });

    // -------------------------------------------------------------------------
    // STEP 3: Subject CRUD
    // -------------------------------------------------------------------------
    await test(3, "getSubjects returns sorted subjects list", async () => {
        const origFind = Subject.find;
        Subject.find = () => ({
            sort: async () => [
                { _id: "1", subjectCode: "19CS404", subjectName: "DBMS" },
                { _id: "2", subjectCode: "19CS405", subjectName: "OS" }
            ]
        });
        try {
            const res = mockRes();
            await getSubjects({}, res);
            assert.strictEqual(res.body.success, true);
            assert.strictEqual(res.body.subjects.length, 2);
        } finally {
            Subject.find = origFind;
        }
    });

    await test(3, "createSubject creates subject and updateSubject rejects missing fields", async () => {
        const origCreate = Subject.create;
        Subject.create = async (doc) => ({ _id: "s1", ...doc });
        try {
            const rCreate = mockRes();
            await createSubject({ body: { subjectCode: "19CS404", subjectName: "DBMS" } }, rCreate);
            assert.strictEqual(rCreate.statusCode, 201);
            assert.strictEqual(rCreate.body.subject.subjectCode, "19CS404");

            const rBadUpdate = mockRes();
            await updateSubject({ params: { subjectId: "s1" }, body: { subjectCode: "" } }, rBadUpdate);
            assert.strictEqual(rBadUpdate.statusCode, 400);
        } finally {
            Subject.create = origCreate;
        }
    });

    // -------------------------------------------------------------------------
    // STEP 4: Experiment URL Validation (isRepo / isFile)
    // -------------------------------------------------------------------------
    await test(4, "Experiment creation validates GitHub URLs and rejects invalid types", async () => {
        const origCreate = Experiment.create;
        const origGetReadme = githubService.getRepositoryReadme;
        Experiment.create = async (doc) => ({ _id: "e1", ...doc });
        githubService.getRepositoryReadme = async () => "";
        try {
            const badHost = mockRes();
            await createExperiment(
                {
                    params: { subjectId: "s1" },
                    body: { experimentNumber: 1, experimentTitle: "T", githubUrl: "https://gitlab.com/u/repo" }
                },
                badHost
            );
            assert.strictEqual(badHost.statusCode, 400);

            const singleSeg = mockRes();
            await createExperiment(
                {
                    params: { subjectId: "s1" },
                    body: { experimentNumber: 1, experimentTitle: "T", githubUrl: "https://github.com/onlyuser" }
                },
                singleSeg
            );
            assert.strictEqual(singleSeg.statusCode, 400);

            const mismatchFile = mockRes();
            await createExperiment(
                {
                    params: { subjectId: "s1" },
                    body: {
                        experimentNumber: 1,
                        experimentTitle: "T",
                        githubUrl: "https://github.com/u/repo",
                        isFile: true,
                        isRepo: false
                    }
                },
                mismatchFile
            );
            assert.strictEqual(mismatchFile.statusCode, 400);
        } finally {
            Experiment.create = origCreate;
            githubService.getRepositoryReadme = origGetReadme;
        }
    });

    // -------------------------------------------------------------------------
    // STEP 5: GitHub Token Encryption & Fork Guards
    // -------------------------------------------------------------------------
    await test(5, "encryptToken / decryptToken roundtrip succeeds and rejects tampered data", () => {
        const plain = "gho_exampleSuperSecretToken123456";
        const encrypted = githubService.encryptToken(plain);
        assert.notStrictEqual(encrypted, plain);
        assert.strictEqual(encrypted.split(":").length, 3);
        assert.strictEqual(githubService.decryptToken(encrypted), plain);
        assert.strictEqual(githubService.decryptToken("invalid:cipher:text"), null);
    });

    await test(5, "forkRepository rejects missing owner/repo (400) and missing token (401)", async () => {
        await assert.rejects(
            () => githubService.forkRepository("", "repo", { accessToken: "t" }),
            (err) => err.statusCode === 400
        );
        await assert.rejects(
            () => githubService.forkRepository("owner", "repo", { accessToken: null }),
            (err) => err.statusCode === 401
        );
    });

    // -------------------------------------------------------------------------
    // STEP 6: QR Code Data URLs & Official Saveetha PDF Generation
    // -------------------------------------------------------------------------
    await test(6, "generateQrCodes deduplicates valid URLs and skips invalid ones", async () => {
        const res = mockRes();
        await generateQrCodes(
            { body: { urls: ["https://github.com/u/repo", "ftp://bad", "https://github.com/u/repo"] } },
            res
        );
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(Object.keys(res.body.qrCodes).length, 1);
        assert.ok(res.body.qrCodes["https://github.com/u/repo"].startsWith("data:image/png;base64,"));
    });

    await test(6, "generateRecordPdf compiles a valid PDF buffer starting with %PDF-", async () => {
        const pdfBuffer = await generateRecordPdf({
            student: { studentName: "Test Student", registerNumber: "212225240001" },
            subject: { subjectCode: "19CS404", subjectName: "DBMS" },
            declaration: { confirmed: true, date: "26/12/2026" },
            experiments: [
                {
                    experimentNumber: 1,
                    date: "01/12/2026",
                    experimentTitle: "ER Diagram",
                    githubUrl: "https://github.com/test/19CS404-ER-Diagram",
                    mark: "10"
                }
            ]
        });
        assert.ok(Buffer.isBuffer(pdfBuffer));
        assert.ok(pdfBuffer.length > 1000);
        assert.strictEqual(pdfBuffer.slice(0, 5).toString("ascii"), "%PDF-");
    });

    // -------------------------------------------------------------------------
    // STEP 7: Support / Bug Reports
    // -------------------------------------------------------------------------
    await test(7, "submitBugReport validates inputs and creates open bug report", async () => {
        const origCreate = BugReport.create;
        BugReport.create = async (doc) => ({ _id: "b1", status: "open", ...doc });
        try {
            const bad = mockRes();
            await submitBugReport({ headers: {}, body: { title: "Hi", description: "Short" } }, bad);
            assert.strictEqual(bad.statusCode, 400);

            const ok = mockRes();
            await submitBugReport(
                {
                    headers: { "user-agent": "test-runner" },
                    body: {
                        title: "Preview alignment issue",
                        description: "The QR code cell wraps unexpectedly on small screens.",
                        category: "UI / Layout",
                        reporterEmail: "student@college.edu"
                    }
                },
                ok
            );
            assert.strictEqual(ok.statusCode, 201);
            assert.strictEqual(ok.body.success, true);
        } finally {
            BugReport.create = origCreate;
        }
    });

    // -------------------------------------------------------------------------
    // STEP 8: Subject Requests
    // -------------------------------------------------------------------------
    await test(8, "submitSubjectRequest validates required fields and GitHub URLs", async () => {
        const origCreate = SubjectRequest.create;
        SubjectRequest.create = async (doc) => ({ _id: "sr1", status: "pending", ...doc });
        try {
            const bad = mockRes();
            await createSubjectRequest({ student: { studentId: "st1" }, body: { subjectCode: "", subjectName: "" } }, bad);
            assert.strictEqual(bad.statusCode, 400);

            const badUrl = mockRes();
            await createSubjectRequest(
                {
                    student: { studentId: "st1" },
                    body: {
                        subjectCode: "19CS501",
                        subjectName: "Compiler Design",
                        experiments: [
                            { experimentNumber: 1, experimentTitle: "Lexer", githubUrl: "https://notgithub.com/a/b" }
                        ]
                    }
                },
                badUrl
            );
            assert.strictEqual(badUrl.statusCode, 400);
        } finally {
            SubjectRequest.create = origCreate;
        }
    });

    console.log(`\nALL ${passed} APPLICATION TESTS PASSED`);
}

main().catch((err) => {
    console.error("TEST FAILED:", err);
    process.exit(1);
});
