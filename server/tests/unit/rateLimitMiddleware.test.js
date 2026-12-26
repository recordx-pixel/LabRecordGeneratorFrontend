const assert = require("assert");
const { createRateLimiter } = require("../../src/middleware/rateLimitMiddleware");

const mockRes = () => ({
    statusCode: 200,
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(d) { this.body = d; return this; }
});

async function run() {
    let passed = 0;

    const limiter = createRateLimiter({
        name: "unit-rl",
        windowMs: 60000,
        max: 2,
        message: "Rate limit hit"
    });

    const ip1 = { ip: "10.0.0.1", headers: {} };
    const ip2 = { ip: "10.0.0.2", headers: {} };

    let c1 = 0;
    limiter(ip1, mockRes(), () => c1++);
    limiter(ip1, mockRes(), () => c1++);
    const blocked = mockRes();
    limiter(ip1, blocked, () => c1++);
    assert.strictEqual(c1, 2);
    assert.strictEqual(blocked.statusCode, 429);
    passed++;
    console.log("PASS [unit/rateLimitMiddleware] blocks IP after max quota with 429");

    let c2 = 0;
    limiter(ip2, mockRes(), () => c2++);
    assert.strictEqual(c2, 1);
    passed++;
    console.log("PASS [unit/rateLimitMiddleware] isolates quotas per client IP");

    console.log(`UNIT rateLimitMiddleware: ${passed} passed`);
}

if (require.main === module) {
    run().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = run;
