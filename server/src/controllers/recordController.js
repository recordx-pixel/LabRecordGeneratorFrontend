const Student = require("../models/Student");
const Subject = require("../models/Subject");
const Experiment = require("../models/Experiment");

const {
    getUserRepositories,
    decryptToken
} = require("../services/githubService");

const {
    matchExperimentsWithRepositories
} = require("../services/recordService");

const {
    generateRecordPdf
} = require("../services/pdfService");


const generateRecord = async (req, res) => {
    try {
        const {
            registerNumber,
            studentName,
            githubUsername,
            subjectCode,
            subjectName
        } = req.body;

        // 1. Validate request
        if (
            !registerNumber ||
            !studentName ||
            !githubUsername ||
            !subjectCode ||
            !subjectName
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Register number, student name, GitHub username, subject code and subject name are required"
            });
        }

        // 2. Find subject using subject code
        const subject = await Subject.findOne({
            subjectCode
        });

        if (!subject) {
            return res.status(404).json({
                success: false,
                message: "Subject not found"
            });
        }

        // 3. Get experiments for the subject
        const experiments = await Experiment.find({
            subjectId: subject._id
        }).sort({
            experimentNumber: 1
        });


        // 4. Fetch public GitHub repositories (use student's connected OAuth account when available)
        const forceRefresh = req.body.forceRefresh === true;

        let effectiveGithubUsername = githubUsername.trim();
        let accessToken = null;

        if (req.student?.studentId) {
            const studentDoc = await Student.findById(req.student.studentId).select(
                "+githubAccessToken"
            );

            if (studentDoc?.githubConnected && studentDoc.githubUsername) {
                effectiveGithubUsername = studentDoc.githubUsername;
                accessToken = decryptToken(studentDoc.githubAccessToken);
            }
        }

        const repositories = await getUserRepositories(
            effectiveGithubUsername,
            { forceRefresh, accessToken }
        );

        // 5. Match experiments with repositories
        const matchedExperiments =
            matchExperimentsWithRepositories(
                experiments,
                repositories
            );

        // 6. Build temporary record data
        const record = {
            student: {
                registerNumber,
                studentName,
                githubUsername: effectiveGithubUsername
            },

            subject: {
                subjectCode,
                subjectName
            },

            experiments: matchedExperiments
        };

        // 7. Return temporary record and fetched public repositories for manual matching
        res.json({
            success: true,
            record,
            repositories
        });

    } catch (error) {
        if (error.code === "GITHUB_TOKEN_INVALID" && req.student?.studentId) {
            await Student.findByIdAndUpdate(req.student.studentId, {
                githubConnected: false,
                githubConnectedAt: null,
                $unset: { githubAccessToken: 1 }
            });
            return res.status(401).json({
                success: false,
                message: error.message
            });
        }

        console.error(error);

        res.status(error.statusCode || 500).json({
            success: false,
            message: error.message
        });
    }
};

const generatePdf = async (req, res) => {
    try {
        const record = req.body;

        /*
         * Basic validation.
         *
         * The PDF endpoint receives the FINAL
         * user-edited record from React.
         */
        if (!record) {
            return res.status(400).json({
                success: false,
                message: "Record data is required"
            });
        }

        if (
            !record.student ||
            !record.subject ||
            !Array.isArray(record.experiments)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid record structure"
            });
        }

        /*
         * PDF can only be generated after
         * user approval.
         */
        if (record.declaration?.confirmed !== true) {
            return res.status(400).json({
                success: false,
                message:
                    "Record must be approved before PDF generation"
            });
        }

        /*
         * Generate PDF in memory.
         *
         * Nothing is stored in MongoDB.
         */
        const pdfBuffer =
            await generateRecordPdf(record);

        /*
         * Tell browser this is a PDF.
         */
        res.setHeader(
            "Content-Type",
            "application/pdf"
        );

        res.setHeader(
            "Content-Disposition",
            'attachment; filename="RecordX-Record.pdf"'
        );

        res.setHeader(
            "Content-Length",
            pdfBuffer.length
        );

        res.send(pdfBuffer);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    generateRecord,
    generatePdf
};