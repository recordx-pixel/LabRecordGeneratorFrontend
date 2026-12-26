const assert = require("assert");
const jwt = require("jsonwebtoken");
process.env.JWT_SECRET = process.env.JWT_SECRET || "unit-test-jwt-secret";

const {
    requireAdmin,
    requireStudent,
    requireStudentOrAdmin
} = require("../../src/middleware/authMiddleware");

const mockRes = () => ({
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(d) { this.body = d; return this; }
});

async function run() {
    const adminToken = jwt.sign({ role: "admin", username: "admin" }, process.env.JWT_SECRET);
    const studentToken = jwt.sign({ role: "student", studentId: "st1" }, process.env.JWT_SECRET);
    let passed = 0;

    const ok = (name, fn) => {
        fn();
        passed++;
        console.log(`PASS [unit/authMiddleware] ${name}`);
    };

    ok("returns 401 when Authorization header is missing", () => {
        const res = mockRes();
        requireAdmin({ headers: {} }, res, () => { throw new Error("should not pass"); });
        assert.strictEqual(res.statusCode, 401);
    });

    ok("returns 401 for invalid JWT", () => {
        const res = mockRes();
        requireStudent({ headers: { authorization: "Bearer invalid.jwt" } }, res, () => { throw new Error("should not pass"); });
        assert.strictEqual(res.statusCode, 401);
    });

    ok("requireAdmin allows admin and denies student (403)", () => {
        let called = false;
        requireAdmin({ headers: { authorization: `Bearer ${adminToken}` } }, mockRes(), () => (called = true));
        assert.strictEqual(called, true);

        const res = mockRes();
        requireAdmin({ headers: { authorization: `Bearer ${studentToken}` } }, res, () => {});
        assert.strictEqual(res.statusCode, 403);
    });

    ok("requireStudent allows student and denies admin (403)", () => {
        let called = false;
        requireStudent({ headers: { authorization: `Bearer ${studentToken}` } }, mockRes(), () => (called = true));
        assert.strictEqual(called, true);

        const res = mockRes();
        requireStudent({ headers: { authorization: `Bearer ${adminToken}` } }, res, () => {});
        assert.strictEqual(res.statusCode, 403);
    });

    ok("requireStudentOrAdmin allows both student and admin", () => {
        let a = false, s = false;
        requireStudentOrAdmin({ headers: { authorization: `Bearer ${adminToken}` } }, mockRes(), () => (a = true));
        requireStudentOrAdmin({ headers: { authorization: `Bearer ${studentToken}` } }, mockRes(), () => (s = true));
        assert.strictEqual(a, true);
        assert.strictEqual(s, true);
    });

    console.log(`UNIT authMiddleware: ${passed} passed`);
}

if (require.main === module) {
    run().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = run;
