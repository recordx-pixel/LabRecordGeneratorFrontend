const assert = require("assert");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = process.env.JWT_SECRET || "e2e-test-jwt-secret";
process.env.GITHUB_TOKEN_ENCRYPTION_KEY = process.env.GITHUB_TOKEN_ENCRYPTION_KEY || "e2e-test-enc-key";

const Subject = require("../../src/models/Subject");
const recordRoutes = require("../../src/routes/recordRoutes");
const subjectRoutes = require("../../src/routes/subjectRoutes");
const experimentRoutes = require("../../src/routes/experimentRoutes");
const supportRoutes = require("../../src/routes/supportRoutes");

async function run() {
    let passed = 0;
    const origSubjectFind = Subject.find;
    Subject.find = () => ({
        sort: async () => [{ _id: "s1", subjectCode: "19CS404", subjectName: "DBMS" }]
    });

    const app = express();
    app.use(express.json());
    app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
    app.use("/api/subjects", subjectRoutes);
    app.use("/api", experimentRoutes);
    app.use("/api/records", recordRoutes);
    app.use("/api/support", supportRoutes);

    const server = await new Promise((resolve) => {
        const s = app.listen(0, () => resolve(s));
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const adminToken = jwt.sign({ role: "admin", username: "admin" }, process.env.JWT_SECRET);
    const studentToken = jwt.sign({ role: "student", studentId: "st1" }, process.env.JWT_SECRET);

    try {
        // 1. Health check
        const h = await fetch(`${baseUrl}/health`);
        assert.strictEqual(h.status, 200);
        const hBody = await h.json();
        assert.strictEqual(hBody.status, "ok");
        passed++;
        console.log("PASS [e2e/api] GET /api/health returns 200 ok");

        // 2. Subjects public list
        const s = await fetch(`${baseUrl}/subjects`);
        assert.strictEqual(s.status, 200);
        const sBody = await s.json();
        assert.strictEqual(sBody.subjects[0].subjectCode, "19CS404");
        passed++;
        console.log("PASS [e2e/api] GET /api/subjects returns catalog");

        // 3. Protected routes reject unauthenticated calls (401)
        const unauth = await fetch(`${baseUrl}/records/qr-codes`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ urls: ["https://github.com/u/r"] })
        });
        assert.strictEqual(unauth.status, 401);
        passed++;
        console.log("PASS [e2e/api] POST /api/records/qr-codes rejects unauthenticated (401)");

        // 4. Student can generate QR codes over HTTP
        const qr = await fetch(`${baseUrl}/records/qr-codes`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${studentToken}`
            },
            body: JSON.stringify({ urls: ["https://github.com/u/r"] })
        });
        assert.strictEqual(qr.status, 200);
        const qrBody = await qr.json();
        assert.ok(qrBody.qrCodes["https://github.com/u/r"].startsWith("data:image/png;base64,"));
        passed++;
        console.log("PASS [e2e/api] POST /api/records/qr-codes succeeds for student JWT");

        // 5. Admin can compile PDF over HTTP and receive real %PDF- bytes
        const pdf = await fetch(`${baseUrl}/records/pdf`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                student: { studentName: "Admin Preview", registerNumber: "212225240001" },
                subject: { subjectCode: "19CS404", subjectName: "DBMS" },
                declaration: { confirmed: true, date: "26/12/2026" },
                experiments: [
                    {
                        experimentNumber: 1,
                        experimentTitle: "ER Diagram",
                        githubUrl: "https://github.com/u/er-diagram"
                    }
                ]
            })
        });
        assert.strictEqual(pdf.status, 200);
        assert.strictEqual(pdf.headers.get("content-type"), "application/pdf");
        const buf = Buffer.from(await pdf.arrayBuffer());
        assert.strictEqual(buf.slice(0, 5).toString("ascii"), "%PDF-");
        passed++;
        console.log("PASS [e2e/api] POST /api/records/pdf returns application/pdf for admin JWT");

        // 6. Admin-only route blocks student JWT (403)
        const forbidden = await fetch(`${baseUrl}/subjects`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${studentToken}`
            },
            body: JSON.stringify({ subjectCode: "X", subjectName: "Y" })
        });
        assert.strictEqual(forbidden.status, 403);
        passed++;
        console.log("PASS [e2e/api] POST /api/subjects blocks student JWT with 403");
    } finally {
        Subject.find = origSubjectFind;
        await new Promise((resolve) => server.close(resolve));
    }

    console.log(`E2E api: ${passed} passed`);
}

if (require.main === module) {
    run().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = run;
