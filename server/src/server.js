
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
const githubRoutes = require("./routes/githubRoutes");
const supportRoutes = require("./routes/supportRoutes");
const subjectRequestRoutes = require("./routes/subjectRequestRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// Trust first reverse proxy (Render) so req.ip resolves to the real client IP for rate limiting.
app.set("trust proxy", 1);

// Allow the deployed frontend and local development frontend (normalized without trailing slashes).
const normalizeOrigin = (url) => (url || "").trim().replace(/\/+$/, "");
const allowedOrigins = [
    normalizeOrigin(process.env.CLIENT_URL),
    "http://localhost:5173"
].filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
            return callback(null, true);
        }

        return callback(new Error("Origin not allowed by CORS"));
    }
}));

app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        success: true,
        status: "ready",
        message: "RecordX backend is running"
    });
});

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

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/auth/student", studentAuthRoutes);
app.use("/api/github", githubRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/subject-requests", subjectRequestRoutes);
app.use("/api/records", recordRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/subjects", subjectRoutes);
app.use("/api", experimentRoutes);

// Connect to MongoDB before accepting requests.
const startServer = async () => {
    try {
        await connectDatabase();

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`RecordX backend running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
