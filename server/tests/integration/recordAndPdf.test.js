const assert = require("assert");
const { generateRecordPdf } = require("../../src/services/pdfService");
const { generateQrCodes } = require("../../src/controllers/recordController");
const { matchExperimentsWithRepositoriesWithReadme } = require("../../src/services/recordService");

const mockRes = () => ({
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(d) { this.body = d; return this; }
});

async function run() {
    let passed = 0;

    // 1. Match experiments -> generate QR codes -> compile Saveetha PDF
    const matched = await matchExperimentsWithRepositoriesWithReadme(
        [
            {
                experimentNumber: 1,
                experimentTitle: "ER Diagram",
                repositoryName: "19CS404-ER",
                githubUrl: "https://github.com/faculty/19CS404-ER",
                isRepo: true,
                isFile: false
            }
        ],
        [{ name: "19CS404-ER", htmlUrl: "https://github.com/student/19CS404-ER" }],
        {}
    );
    assert.strictEqual(matched[0].matched, true);
    assert.strictEqual(matched[0].templateGithubUrl, "https://github.com/faculty/19CS404-ER");

    const qrRes = mockRes();
    await generateQrCodes({ body: { urls: [matched[0].githubUrl, "not-a-url"] } }, qrRes);
    assert.strictEqual(qrRes.statusCode, 200);
    assert.ok(qrRes.body.qrCodes[matched[0].githubUrl].startsWith("data:image/png;base64,"));
    assert.strictEqual(Object.keys(qrRes.body.qrCodes).length, 1);
    passed++;
    console.log("PASS [integration/recordAndPdf] match -> QR code generation flow succeeds");

    const pdfBuf = await generateRecordPdf({
        student: { studentName: "Test Student", registerNumber: "212225240104" },
        subject: { subjectCode: "19CS404", subjectName: "DBMS" },
        declaration: { confirmed: true, date: "26/12/2026" },
        experiments: matched.map((m) => ({ ...m, date: "01/12/2026", mark: "10" }))
    });
    assert.ok(Buffer.isBuffer(pdfBuf));
    assert.ok(pdfBuf.length > 1000);
    assert.strictEqual(pdfBuf.slice(0, 5).toString("ascii"), "%PDF-");
    passed++;
    console.log("PASS [integration/recordAndPdf] compiles official Saveetha PDF buffer");

    console.log(`INTEGRATION recordAndPdf: ${passed} passed`);
}

if (require.main === module) {
    run().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = run;
