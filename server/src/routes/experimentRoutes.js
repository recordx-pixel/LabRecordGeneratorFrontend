const express = require("express");

const {
    getExperimentsBySubject,
    createExperiment,
    updateExperiment,
    deleteExperiment
} = require("../controllers/experimentController");

const router = express.Router();

router.get("/subjects/:subjectId/experiments", getExperimentsBySubject);
router.post("/subjects/:subjectId/experiments", createExperiment);
router.put("/experiments/:experimentId", updateExperiment);
router.delete("/experiments/:experimentId", deleteExperiment);

module.exports = router;