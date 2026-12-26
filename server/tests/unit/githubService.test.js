const assert = require("assert");
process.env.JWT_SECRET = process.env.JWT_SECRET || "unit-test-jwt-secret";
process.env.GITHUB_TOKEN_ENCRYPTION_KEY = process.env.GITHUB_TOKEN_ENCRYPTION_KEY || "unit-test-enc-key";

const {
    encryptToken,
    decryptToken,
    forkRepository,
    clearUserRepositoryCache
} = require("../../src/services/githubService");

async function run() {
    let passed = 0;
    const ok = async (name, fn) => {
        await fn();
        passed++;
        console.log(`PASS [unit/githubService] ${name}`);
    };

    await ok("encryptToken and decryptToken perform AES-256-GCM roundtrip", () => {
        const token = "gho_testTokenValue12345";
        const encrypted = encryptToken(token);
        assert.notStrictEqual(encrypted, token);
        assert.strictEqual(encrypted.split(":").length, 3);
        assert.strictEqual(decryptToken(encrypted), token);
    });

    await ok("decryptToken returns null for malformed or tampered ciphertext", () => {
        assert.strictEqual(decryptToken("not-valid"), null);
        assert.strictEqual(decryptToken("aa:bb:cc"), null);
        assert.strictEqual(decryptToken(null), null);
    });

    await ok("forkRepository rejects missing owner/repo (400) and missing token (401)", async () => {
        await assert.rejects(() => forkRepository("", "repo", { accessToken: "t" }), (e) => e.statusCode === 400);
        await assert.rejects(() => forkRepository("owner", "repo", {}), (e) => e.statusCode === 401);
    });

    await ok("clearUserRepositoryCache tolerates empty username", () => {
        clearUserRepositoryCache("");
        clearUserRepositoryCache("octocat");
    });

    console.log(`UNIT githubService: ${passed} passed`);
}

if (require.main === module) {
    run().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = run;
