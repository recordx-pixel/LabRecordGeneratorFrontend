import React, { useEffect, useState } from "react";
import {
    Sparkles,
    FileText,
    CheckCircle2,
    BookOpen,
    User,
    Hash,
    GitBranch,
    AlertCircle,
    RefreshCw,
    Layers
} from "lucide-react";
import RecordPreview from "../components/RecordPreview";
import Toast from "../components/Toast";
import * as api from "../services/api";

export default function StudentPage({ subjects = [], onRefetchSubjects }) {
    // Form Inputs
    const [registerNumber, setRegisterNumber] = useState("");
    const [studentName, setStudentName] = useState("");
    const [githubUsername, setGithubUsername] = useState("");
    const [selectedSubjectId, setSelectedSubjectId] = useState("");
    const [subjectCode, setSubjectCode] = useState("");
    const [subjectName, setSubjectName] = useState("");

    // Subject data state (if not passed or needs fresh load)
    const [subjectList, setSubjectList] = useState(subjects);
    const [isLoadingSubjects, setIsLoadingSubjects] = useState(false);

    // Record Generation & Preview States
    const [isGenerating, setIsGenerating] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const [generatedRecord, setGeneratedRecord] = useState(null);

    // Feedback States
    const [formError, setFormError] = useState("");
    const [toast, setToast] = useState({ type: "", message: "" });

    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => {
            setToast({ type: "", message: "" });
        }, 5000);
    };

    // Keep internal subjectList synchronized with subjects prop
    useEffect(() => {
        if (subjects && subjects.length > 0) {
            setSubjectList(subjects);
        } else {
            loadSubjects();
        }
    }, [subjects]);

    const loadSubjects = async () => {
        try {
            setIsLoadingSubjects(true);
            const data = await api.getSubjects();
            setSubjectList(data || []);
        } catch (err) {
            console.error("Error fetching subjects:", err);
        } finally {
            setIsLoadingSubjects(false);
        }
    };

    // When a subject is selected from dropdown, sync subjectCode and subjectName
    const handleSubjectDropdownChange = (e) => {
        const subId = e.target.value;
        setSelectedSubjectId(subId);
        setFormError("");

        if (!subId) {
            setSubjectCode("");
            setSubjectName("");
            return;
        }

        const found = subjectList.find((s) => s._id === subId);
        if (found) {
            setSubjectCode(found.subjectCode);
            setSubjectName(found.subjectName);
        }
    };

    const handleGenerateRecord = async (e) => {
        e.preventDefault();
        setFormError("");

        // Validation
        if (!registerNumber.trim()) {
            setFormError("Register Number is required.");
            return;
        }
        if (!studentName.trim()) {
            setFormError("Student Name is required.");
            return;
        }
        if (!githubUsername.trim()) {
            setFormError("GitHub Username is required.");
            return;
        }
        if (!subjectCode.trim()) {
            setFormError("Subject Code is required.");
            return;
        }
        if (!subjectName.trim()) {
            setFormError("Subject Name is required.");
            return;
        }

        try {
            setIsGenerating(true);
            const payload = {
                registerNumber: registerNumber.trim(),
                studentName: studentName.trim(),
                githubUsername: githubUsername.trim(),
                subjectCode: subjectCode.trim(),
                subjectName: subjectName.trim()
            };

            const recordData = await api.generateRecord(payload);

            // Initialize default date & confirmation in declaration
            const initializedRecord = {
                ...recordData,
                declaration: {
                    confirmed: false,
                    date: new Date().toLocaleDateString("en-GB")
                },
                experiments: (recordData.experiments || []).map((exp) => ({
                    ...exp,
                    date: exp.date || new Date().toLocaleDateString("en-GB"),
                    mark: exp.mark !== undefined && exp.mark !== null ? exp.mark : ""
                }))
            };

            setGeneratedRecord(initializedRecord);
            showToast("success", "Laboratory record generated successfully! Review and edit details below.");

            // Smooth scroll to preview
            setTimeout(() => {
                const previewElement = document.getElementById("record-preview-section");
                if (previewElement) {
                    previewElement.scrollIntoView({ behavior: "smooth" });
                }
            }, 100);

        } catch (error) {
            console.error("Generate record error:", error);
            setFormError(error.message || "Failed to generate record. Please verify GitHub username and subject.");
            showToast("error", error.message || "Failed to generate record.");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleDownloadPdf = async (finalRecord) => {
        if (!finalRecord) return;

        if (finalRecord.declaration?.confirmed !== true) {
            showToast("error", "You must confirm and approve the declaration before generating the PDF.");
            return;
        }

        try {
            setIsDownloadingPdf(true);
            const blob = await api.generateRecordPdf(finalRecord);

            // Create download anchor and click
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.style.display = "none";
            a.href = url;
            const filename = `RecordX-${finalRecord.student?.registerNumber || "Student"}-${finalRecord.subject?.subjectCode || "Record"}.pdf`;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);

            showToast("success", "Official Record PDF downloaded successfully!");
        } catch (error) {
            console.error("PDF download error:", error);
            showToast("error", error.message || "Failed to generate PDF. Please try again.");
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    const handleReset = () => {
        setGeneratedRecord(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <div className="student-page-container">
            {toast.message && (
                <Toast
                    type={toast.type}
                    message={toast.message}
                    onClose={() => setToast({ type: "", message: "" })}
                />
            )}

            {/* Hero Banner */}
            <div className="student-hero">
                <div className="student-badge">
                    <Sparkles size={14} />
                    <span>Student Record Portal</span>
                </div>
                <h1 className="student-logo">RecordX</h1>
                <p className="student-tagline">Your Lab Record, Simplified.</p>
                <p className="student-description">
                    Automatically match experiments from your GitHub repositories and generate
                    an official, editable laboratory record ready for academic submission.
                </p>
            </div>

            <div className="student-content-grid">
                {/* Step 1: Configuration Form */}
                <div className="student-form-card">
                    <div className="card-header-gradient">
                        <FileText size={20} />
                        <div>
                            <h3>Student & Subject Configuration</h3>
                            <p style={{ fontSize: "0.8rem", opacity: 0.9, marginTop: "2px" }}>
                                Enter your credentials and select your course to generate record
                            </p>
                        </div>
                    </div>

                    <form onSubmit={handleGenerateRecord} className="student-form">
                        {formError && (
                            <div className="form-error-banner">
                                <AlertCircle size={18} />
                                <span>{formError}</span>
                            </div>
                        )}

                        <div className="form-grid-student">
                            <div className="form-group">
                                <label htmlFor="regNum">
                                    <Hash size={14} className="input-icon" /> Register Number *
                                </label>
                                <input
                                    id="regNum"
                                    type="text"
                                    className="form-control"
                                    value={registerNumber}
                                    onChange={(e) => {
                                        setRegisterNumber(e.target.value);
                                        setFormError("");
                                    }}
                                    placeholder="e.g. 212225240107"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="stuName">
                                    <User size={14} className="input-icon" /> Student Name *
                                </label>
                                <input
                                    id="stuName"
                                    type="text"
                                    className="form-control"
                                    value={studentName}
                                    onChange={(e) => {
                                        setStudentName(e.target.value);
                                        setFormError("");
                                    }}
                                    placeholder="e.g. Prahathieswaran"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="ghUser">
                                    <GitBranch size={14} className="input-icon" /> GitHub Username *
                                </label>
                                <input
                                    id="ghUser"
                                    type="text"
                                    className="form-control"
                                    value={githubUsername}
                                    onChange={(e) => {
                                        setGithubUsername(e.target.value);
                                        setFormError("");
                                    }}
                                    placeholder="e.g. octocat"
                                    required
                                />
                                <span className="input-hint">Public repositories will be scanned for experiment matches</span>
                            </div>

                            <div className="form-group">
                                <label htmlFor="subSelect">
                                    <BookOpen size={14} className="input-icon" /> Select Subject *
                                </label>
                                <select
                                    id="subSelect"
                                    className="form-control select-control"
                                    value={selectedSubjectId}
                                    onChange={handleSubjectDropdownChange}
                                >
                                    <option value="">-- Choose Subject from Catalog --</option>
                                    {subjectList.map((sub) => (
                                        <option key={sub._id} value={sub._id}>
                                            {sub.subjectCode} — {sub.subjectName}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label htmlFor="subCodeInput">Subject Code *</label>
                                <input
                                    id="subCodeInput"
                                    type="text"
                                    className="form-control"
                                    value={subjectCode}
                                    onChange={(e) => {
                                        setSubjectCode(e.target.value);
                                        setFormError("");
                                    }}
                                    placeholder="e.g. 19CS404"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="subNameInput">Subject Name *</label>
                                <input
                                    id="subNameInput"
                                    type="text"
                                    className="form-control"
                                    value={subjectName}
                                    onChange={(e) => {
                                        setSubjectName(e.target.value);
                                        setFormError("");
                                    }}
                                    placeholder="e.g. Database Management System"
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-submit-row">
                            <button
                                type="submit"
                                className="btn btn-primary btn-block btn-lg"
                                disabled={isGenerating}
                            >
                                {isGenerating ? (
                                    <>
                                        <RefreshCw className="animate-spin" size={18} />
                                        <span>Matching GitHub Repositories & Generating Record...</span>
                                    </>
                                ) : (
                                    <>
                                        <Sparkles size={18} />
                                        <span>Generate Record</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>

                {/* Step 2 & 3: Editable Preview and PDF Download */}
                {generatedRecord && (
                    <div id="record-preview-section">
                        <RecordPreview
                            record={generatedRecord}
                            setRecord={setGeneratedRecord}
                            onDownloadPdf={handleDownloadPdf}
                            isDownloadingPdf={isDownloadingPdf}
                            onReset={handleReset}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
