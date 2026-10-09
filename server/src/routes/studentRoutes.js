const express = require("express");

const {
    getStudents,
    createStudent,
    updateStudent,
    deleteStudent
} = require("../controllers/studentController");

const router = express.Router();

router.get("/", getStudents);

router.post("/", createStudent);

router.put("/:studentId", updateStudent);

router.delete("/:studentId", deleteStudent);

module.exports = router;