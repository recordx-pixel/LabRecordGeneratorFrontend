const express = require("express");

const {
    getExperimentsBySubject,
    fetchExperimentReadme,
    createExperiment,
    updateExperiment,
    deleteExperiment
} = require("../controllers/experimentController");

const { requireAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

// Public: students can view experiments
router.get("/subjects/:subjectId/experiments", getExperimentsBySubject);

// Admin only: experiment management
router.post(
    "/experiments/fetch-readme",
    requireAdmin,
    fetchExperimentReadme
);

router.post(
    "/subjects/:subjectId/experiments",
    requireAdmin,
    createExperiment
);

router.put(
    "/experiments/:experimentId",
    requireAdmin,
    updateExperiment
);

router.delete(
    "/experiments/:experimentId",
    requireAdmin,
    deleteExperiment
);

module.exports = router;
