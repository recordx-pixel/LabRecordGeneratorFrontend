const express = require("express");

const {
    getStudents,
    createStudent,
    updateStudent,
    deleteStudent,
    getMyProfile,
    updateMyProfile
} = require("../controllers/studentController");
const { requireStudent } = require("../middleware/authMiddleware");

const router = express.Router();

// Authenticated student self-profile endpoints (registered before /:studentId)
router.get("/me", requireStudent, getMyProfile);
router.put("/me", requireStudent, updateMyProfile);

router.get("/", getStudents);
router.post("/", createStudent);
router.put("/:studentId", updateStudent);
router.delete("/:studentId", deleteStudent);

module.exports = router;
