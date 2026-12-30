const QRCode = require("qrcode");
const Student = require("../models/Student");
const Subject = require("../models/Subject");
const Experiment = require("../models/Experiment");

const {
    getUserRepositories,
    getRepositoryReadme,
    getRepositoryMarkdownFiles,
    decryptToken
} = require("../services/githubService");

const {
    getNormalizedAccounts,
    syncLegacyFieldsFromAccounts,
    fetchCombinedRepositoriesForStudent
} = require("./githubController");

const {
    matchExperimentsWithRepositoriesWithReadme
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


        // 4. Fetch public GitHub repositories across ALL connected OAuth accounts when available
        const forceRefresh = req.body.forceRefresh === true;

        let effectiveGithubUsername = githubUsername.trim();
        let repositories = [];
        const tokenByGithubId = new Map();

        if (req.student?.studentId) {
            const studentDoc = await Student.findById(req.student.studentId).select(
                "+githubAccessToken +githubAccounts.accessToken"
            );

            const connectedAccounts = studentDoc ? getNormalizedAccounts(studentDoc) : [];
            for (const acc of connectedAccounts) {
                const decrypted = decryptToken(acc.accessToken);
                if (acc.githubId && decrypted) {
                    tokenByGithubId.set(acc.githubId, decrypted);
                }
            }

            if (studentDoc && req.body.forFriend !== true) {
                let profileChanged = false;
                const cleanName = studentName.trim();
                const cleanReg = registerNumber.trim();
                const cleanGh = githubUsername.trim();

                if (cleanName && studentDoc.studentName !== cleanName) {
                    studentDoc.studentName = cleanName;
                    profileChanged = true;
                }

                if (cleanReg && studentDoc.registerNumber !== cleanReg) {
                    const regTaken = await Student.findOne({
                        registerNumber: cleanReg,
                        _id: { $ne: studentDoc._id }
                    });
                    if (!regTaken) {
                        studentDoc.registerNumber = cleanReg;
                        profileChanged = true;
                    }
                }

                if (connectedAccounts.length === 0 && cleanGh && studentDoc.githubUsername !== cleanGh) {
                    studentDoc.githubUsername = cleanGh;
                    profileChanged = true;
                }

                if (profileChanged) {
                    await studentDoc.save();
                }
            }

            if (connectedAccounts.length > 0) {
                const requestedAccountId = req.body.accountGithubId
                    ? String(req.body.accountGithubId).trim()
                    : "";
                const targetAccount =
                    (requestedAccountId &&
                        connectedAccounts.find((acc) => acc.githubId === requestedAccountId)) ||
                    connectedAccounts.find((acc) => acc.isPrimary) ||
                    connectedAccounts[0];
                effectiveGithubUsername = targetAccount.username;

                const {
                    repositories: combinedRepos,
                    invalidAccountIds,
                    accountErrors
                } = await fetchCombinedRepositoriesForStudent(studentDoc, {
                    forceRefresh
                });

                if (invalidAccountIds.length > 0) {
                    const remaining = connectedAccounts.filter(
                        (acc) => !invalidAccountIds.includes(acc.githubId)
                    );
                    syncLegacyFieldsFromAccounts(studentDoc, remaining);
                    await studentDoc.save();
                }

                if (combinedRepos.length === 0 && accountErrors.length > 0) {
                    const status = invalidAccountIds.length > 0 ? 401 : 500;
                    return res.status(status).json({
                        success: false,
                        message: accountErrors[0].message
                    });
                }

                repositories = requestedAccountId
                    ? combinedRepos.filter((r) => r.ownerGithubId === requestedAccountId)
                    : combinedRepos;
            } else {
                const publicRepos = await getUserRepositories(effectiveGithubUsername, {
                    forceRefresh
                });
                repositories = publicRepos.map((repo) => ({
                    ...repo,
                    ownerUsername: effectiveGithubUsername
                }));
            }
        } else {
            const publicRepos = await getUserRepositories(effectiveGithubUsername, {
                forceRefresh
            });
            repositories = publicRepos.map((repo) => ({
                ...repo,
                ownerUsername: effectiveGithubUsername
            }));
        }

        // 5. Match experiments with repositories (Phase 1 metadata + Phase 1.5 .md files + Phase 2 README regex)
        const matchedExperiments =
            await matchExperimentsWithRepositoriesWithReadme(
                experiments,
                repositories,
                {
                    getMarkdownFiles: (repo) =>
                        getRepositoryMarkdownFiles(
                            repo.ownerUsername || effectiveGithubUsername,
                            repo.name,
                            {
                                defaultBranch: repo.defaultBranch || "main",
                                forceRefresh,
                                accessToken: repo.ownerGithubId
                                    ? tokenByGithubId.get(repo.ownerGithubId) || null
                                    : null
                            }
                        ),
                    getReadme: (repo) =>
                        getRepositoryReadme(
                            repo.ownerUsername || effectiveGithubUsername,
                            repo.name,
                            {
                                forceRefresh,
                                accessToken: repo.ownerGithubId
                                    ? tokenByGithubId.get(repo.ownerGithubId) || null
                                    : null
                            }
                        )
                }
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

const generateQrCodes = async (req, res) => {
    try {
        const rawUrls = Array.isArray(req.body?.urls) ? req.body.urls : [];
        const uniqueUrls = [
            ...new Set(
                rawUrls
                    .map((u) => String(u || "").trim())
                    .filter((u) => /^https?:\/\//i.test(u))
            )
        ].slice(0, 100);

        const qrCodes = {};
        await Promise.all(
            uniqueUrls.map(async (url) => {
                try {
                    qrCodes[url] = await QRCode.toDataURL(url, {
                        width: 150,
                        margin: 0,
                        errorCorrectionLevel: "M"
                    });
                } catch (err) {
                    console.error("QR dataURL error:", err.message);
                }
            })
        );

        return res.json({
            success: true,
            qrCodes
        });
    } catch (error) {
        console.error("QR codes generation failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to generate QR codes"
        });
    }
};

module.exports = {
    generateRecord,
    generatePdf,
    generateQrCodes
};