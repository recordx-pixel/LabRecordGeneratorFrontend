const express = require("express");

const {
    getSubjects,
    createSubject,
    updateSubject,
    deleteSubject
} = require("../controllers/subjectController");

const router = express.Router();

router.get("/", getSubjects);
router.post("/", createSubject);
router.put("/:subjectId", updateSubject);
router.delete("/:subjectId", deleteSubject);

module.exports = router;