const mongoose = require("mongoose");
const SubjectRequest = require("../models/SubjectRequest");
const Subject = require("../models/Subject");
const Experiment = require("../models/Experiment");

const ALLOWED_STATUSES = new Set(["pending", "approved", "rejected"]);

const extractRepoName = (githubUrl) => {
    try {
        const parsed = new URL(githubUrl);
        const parts = parsed.pathname.split("/").filter(Boolean);
        return parts.length >= 2 ? parts[1].replace(/\.git$/i, "") : "";
    } catch {
        return "";
    }
};

const createSubjectRequest = async (req, res) => {
    try {
        const subjectCode = String(req.body?.subjectCode || "").trim().toUpperCase().slice(0, 30);
        const subjectName = String(req.body?.subjectName || "").trim().slice(0, 160);
        const notes = String(req.body?.notes || "").trim().slice(0, 1000);
        const rawExperiments = Array.isArray(req.body?.experiments) ? req.body.experiments : [];

        if (!subjectCode || !subjectName) {
            return res.status(400).json({
                success: false,
                message: "Subject code and subject name are required."
            });
        }

        if (rawExperiments.length > 30) {
            return res.status(400).json({
                success: false,
                message: "You can include up to 30 experiments per request."
            });
        }

        const sanitizedExperiments = [];
        for (let i = 0; i < rawExperiments.length; i++) {
            const item = rawExperiments[i] || {};
            const expTitle = String(item.experimentTitle || "").trim().slice(0, 200);
            const expUrl = String(item.githubUrl || "").trim().slice(0, 400);
            const expNumRaw = item.experimentNumber;
            const expNum = expNumRaw === "" || expNumRaw === undefined ? i + 1 : Number(expNumRaw);

            // Skip completely blank rows
            if (!expTitle && !expUrl) continue;

            if (!expTitle) {
                return res.status(400).json({
                    success: false,
                    message: `Experiment title is required for row ${i + 1}.`
                });
            }

            if (!Number.isInteger(expNum) || expNum < 1) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid experiment number for "${expTitle}".`
                });
            }

            if (expUrl && !/^https?:\/\/(www\.)?github\.com\/[^/]+\/[^/]+/i.test(expUrl)) {
                return res.status(400).json({
                    success: false,
                    message: `GitHub URL for "${expTitle}" must be a valid https://github.com/owner/repo link.`
                });
            }

            sanitizedExperiments.push({
                experimentNumber: expNum,
                experimentTitle: expTitle,
                githubUrl: expUrl
            });
        }

        const requestDoc = await SubjectRequest.create({
            studentId: req.student.studentId,
            registerNumber: req.body?.registerNumber?.trim() || req.student.registerNumber || "",
            studentName: req.student.studentName,
            studentEmail: req.student.email || "",
            subjectCode,
            subjectName,
            experiments: sanitizedExperiments,
            notes,
            status: "pending"
        });

        return res.status(201).json({
            success: true,
            message: "Subject request submitted to the administrator.",
            request: requestDoc
        });
    } catch (error) {
        console.error("Create subject request error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to submit subject request."
        });
    }
};

const getMySubjectRequests = async (req, res) => {
    try {
        const requests = await SubjectRequest.find({
            studentId: req.student.studentId
        }).sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            requests
        });
    } catch (error) {
        console.error("Get my subject requests error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load your subject requests."
        });
    }
};

const getAllSubjectRequests = async (req, res) => {
    try {
        const filter = {};
        const statusParam = String(req.query.status || "").trim();
        if (statusParam && statusParam !== "all" && ALLOWED_STATUSES.has(statusParam)) {
            filter.status = statusParam;
        }

        const [requests, allRequests] = await Promise.all([
            SubjectRequest.find(filter).sort({ createdAt: -1 }),
            SubjectRequest.find({}, { status: 1 })
        ]);

        const counts = {
            total: allRequests.length,
            pending: allRequests.filter((r) => r.status === "pending").length,
            approved: allRequests.filter((r) => r.status === "approved").length,
            rejected: allRequests.filter((r) => r.status === "rejected").length
        };

        return res.status(200).json({
            success: true,
            requests,
            counts
        });
    } catch (error) {
        console.error("Get all subject requests error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load subject requests."
        });
    }
};

const reviewSubjectRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(requestId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid subject request ID."
            });
        }

        const action = String(req.body?.status || "").trim();
        if (action !== "approved" && action !== "rejected" && action !== "pending") {
            return res.status(400).json({
                success: false,
                message: "Status must be approved, rejected, or pending."
            });
        }

        const adminNote = String(req.body?.adminNote || "").trim().slice(0, 1000);
        const addToCatalog = req.body?.addToCatalog !== false;

        const requestDoc = await SubjectRequest.findById(requestId);
        if (!requestDoc) {
            return res.status(404).json({
                success: false,
                message: "Subject request not found."
            });
        }

        let catalogSummary = null;

        if (action === "approved" && addToCatalog) {
            let subject = await Subject.findOne({ subjectCode: requestDoc.subjectCode });
            let createdSubject = false;

            if (!subject) {
                subject = await Subject.create({
                    subjectCode: requestDoc.subjectCode,
                    subjectName: requestDoc.subjectName
                });
                createdSubject = true;
            }

            let addedExperiments = 0;
            let skippedExperiments = 0;

            for (const exp of requestDoc.experiments || []) {
                const existingExp = await Experiment.findOne({
                    subjectId: subject._id,
                    experimentNumber: exp.experimentNumber
                });

                const repoName = exp.githubUrl ? extractRepoName(exp.githubUrl) : "";

                // Experiment model requires githubUrl and repositoryName
                if (!existingExp && exp.githubUrl && repoName) {
                    await Experiment.create({
                        subjectId: subject._id,
                        experimentNumber: exp.experimentNumber,
                        experimentTitle: exp.experimentTitle,
                        githubUrl: exp.githubUrl,
                        repositoryName: repoName
                    });
                    addedExperiments++;
                } else {
                    skippedExperiments++;
                }
            }

            catalogSummary = {
                createdSubject,
                subjectCode: subject.subjectCode,
                addedExperiments,
                skippedExperiments
            };
        }

        requestDoc.status = action;
        requestDoc.adminNote = adminNote;
        requestDoc.reviewedAt = action === "pending" ? null : new Date();
        await requestDoc.save();

        return res.status(200).json({
            success: true,
            message:
                action === "approved"
                    ? "Subject request approved."
                    : action === "rejected"
                      ? "Subject request rejected."
                      : "Subject request reopened.",
            request: requestDoc,
            catalogSummary
        });
    } catch (error) {
        console.error("Review subject request error:", error.message);
        return res.status(500).json({
            success: false,
            message: error.message || "Unable to review subject request."
        });
    }
};

const deleteSubjectRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(requestId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid subject request ID."
            });
        }

        const deleted = await SubjectRequest.findByIdAndDelete(requestId);
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Subject request not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Subject request deleted."
        });
    } catch (error) {
        console.error("Delete subject request error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to delete subject request."
        });
    }
};

module.exports = {
    createSubjectRequest,
    getMySubjectRequests,
    getAllSubjectRequests,
    reviewSubjectRequest,
    deleteSubjectRequest
};
