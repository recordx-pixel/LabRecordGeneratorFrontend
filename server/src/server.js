require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDatabase = require("./config/database");

const studentRoutes = require("./routes/studentRoutes");
const subjectRoutes = require("./routes/subjectRoutes");
const experimentRoutes = require("./routes/experimentRoutes");
const recordRoutes = require("./routes/recordRoutes");
const authRoutes = require("./routes/authRoutes");
const studentAuthRoutes = require("./routes/studentAuthRoutes");


const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

connectDatabase();

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "RecordX backend is running"
    });
});

app.get("/api/database-test", (req, res) => {
    res.json({
        success: true,
        message: "RecordX MongoDB connection is active"
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/auth/student", studentAuthRoutes);
app.use("/api/records", recordRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/subjects", subjectRoutes);
app.use("/api", experimentRoutes);

app.listen(PORT, () => {
    console.log(`RecordX backend running at http://localhost:${PORT}`);
});