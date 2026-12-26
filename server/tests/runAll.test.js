/**
 * Master Test Runner for RecordX
 * Executes all unit, integration, and end-to-end (*.test.js) suites.
 *
 * Run with: node server/tests/runAll.test.js
 */
const suites = [
    ["unit/readmeParser.test.js", require("./unit/readmeParser.test")],
    ["unit/recordService.test.js", require("./unit/recordService.test")],
    ["unit/githubService.test.js", require("./unit/githubService.test")],
    ["unit/authMiddleware.test.js", require("./unit/authMiddleware.test")],
    ["unit/rateLimitMiddleware.test.js", require("./unit/rateLimitMiddleware.test")],
    ["integration/subjectExperiment.test.js", require("./integration/subjectExperiment.test")],
    ["integration/recordAndPdf.test.js", require("./integration/recordAndPdf.test")],
    ["integration/supportAndRequests.test.js", require("./integration/supportAndRequests.test")],
    ["e2e/api.test.js", require("./e2e/api.test")]
];

async function main() {
    console.log(`Running ${suites.length} RecordX test suites...\n`);
    for (const [label, fn] of suites) {
        await fn();
        console.log(`--- Finished ${label} ---\n`);
    }
    console.log(`ALL ${suites.length} TEST SUITES PASSED`);
}

main().catch((err) => {
    console.error("TEST SUITE FAILED:", err);
    process.exit(1);
});
