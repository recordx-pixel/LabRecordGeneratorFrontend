import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Sparkles,
    FileText,
    BookOpen,
    User,
    Hash,
    GitBranch,
    AlertCircle,
    RefreshCw,
    FlaskConical,
    LogOut
} from "lucide-react";
import RecordPreview from "../components/RecordPreview";
import SubjectSelectDropdown from "../components/SubjectSelectDropdown";
import Toast from "../components/Toast";
import ThemeToggle from "../components/ThemeToggle";
import * as api from "../services/api";

export default function StudentPage() {
    const navigate = useNavigate();

    const [savedStudentUser] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("recordx_student_user") || "null");
        } catch {
            return null;
        }
    });

    // Form Inputs prefilled from student session
    const [registerNumber, setRegisterNumber] = useState(
        () => savedStudentUser?.registerNumber || ""
    );
    const [studentName, setStudentName] = useState(
        () => savedStudentUser?.studentName || ""
    );
    const [githubUsername, setGithubUsername] = useState(
        () => savedStudentUser?.githubUsername || ""
    );
    const [selectedSubjectId, setSelectedSubjectId] = useState("");
    const [subjectCode, setSubjectCode] = useState("");
    const [subjectName, setSubjectName] = useState("");

    const handleLogout = () => {
        localStorage.removeItem("recordx_student_token");
        localStorage.removeItem("recordx_student_user");
        navigate("/", { replace: true });
    };

    // Subject data state
    const [subjectList, setSubjectList] = useState([]);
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

    const loadSubjects = async () => {
        try {
            setIsLoadingSubjects(true);
            const data = await api.getSubjects();
            setSubjectList(data || []);
        } catch (err) {
            console.error("Error fetching subjects:", err);
            showToast("error", "Unable to load subjects from backend.");
        } finally {
            setIsLoadingSubjects(false);
        }
    };

    // Load subjects from backend on mount
    useEffect(() => {
        loadSubjects();
    }, []);

    // When a subject is selected from custom catalog dropdown
    const handleSubjectSelect = (sub) => {
        if (!sub) {
            setSelectedSubjectId("");
            setSubjectCode("");
            setSubjectName("");
            return;
        }
        setSelectedSubjectId(sub._id);
        setSubjectCode(sub.subjectCode || "");
        setSubjectName(sub.subjectName || "");
        setFormError("");
    };

    // Live on-screen preview without downloading
    const handleInstantPreview = async () => {
        setFormError("");

        if (!subjectCode.trim() && !subjectName.trim()) {
            setFormError("Please select a subject from catalog or enter Subject Code and Name to preview.");
            return;
        }

        try {
            setIsGenerating(true);
            let exps = [];

            // If catalog subject is selected, fetch its official experiments from backend
            if (selectedSubjectId) {
                try {
                    const fetched = await api.getExperiments(selectedSubjectId);
                    if (Array.isArray(fetched) && fetched.length > 0) {
                        exps = fetched;
                    }
                } catch (err) {
                    console.warn("Could not fetch experiments for selected subject:", err);
                }
            }

            // Fallback default experiment skeleton if no backend experiments exist yet
            if (exps.length === 0) {
                exps = [
                    { experimentNumber: 1, experimentTitle: "Study of Basic Commands & System Configuration", githubUrl: "" },
                    { experimentNumber: 2, experimentTitle: "Design and Implementation of Core Schema", githubUrl: "" },
                    { experimentNumber: 3, experimentTitle: "Data Manipulation and Query Optimization", githubUrl: "" },
                    { experimentNumber: 4, experimentTitle: "Transaction Management and Integrity Constraints", githubUrl: "" }
                ];
            }

            const usernameClean = githubUsername.trim();
            const instantRecord = {
                student: {
                    registerNumber: registerNumber.trim() || "212225240107",
                    studentName: studentName.trim() || "Student Name",
                    githubUsername: usernameClean || "github-student"
                },
                subject: {
                    subjectCode: subjectCode.trim() || "19CS404",
                    subjectName: subjectName.trim() || "Course Laboratory"
                },
                experiments: exps.map((e, idx) => {
                    const repoSlug = (e.experimentTitle || `exp-${idx + 1}`)
                        .toLowerCase()
                        .replace(/[^a-z0-9]/g, "-")
                        .replace(/-+/g, "-");
                    return {
                        experimentNumber: e.experimentNumber || idx + 1,
                        experimentTitle: e.experimentTitle || `Experiment ${idx + 1}`,
                        githubUrl: e.githubUrl || (usernameClean ? `https://github.com/${usernameClean}/${repoSlug}` : ""),
                        repositoryName: repoSlug,
                        date: new Date().toLocaleDateString("en-GB"),
                        mark: "",
                        matched: Boolean(e.githubUrl)
                    };
                }),
                declaration: {
                    confirmed: false,
                    date: new Date().toLocaleDateString("en-GB")
                }
            };

            setGeneratedRecord(instantRecord);
            showToast("success", "Live preview generated without downloading! You can edit any field below.");

            setTimeout(() => {
                const previewElement = document.getElementById("record-preview-section");
                if (previewElement) {
                    previewElement.scrollIntoView({ behavior: "smooth" });
                }
            }, 100);
        } catch (err) {
            console.error("Instant preview error:", err);
            setFormError(err.message || "Failed to generate instant preview.");
        } finally {
            setIsGenerating(false);
        }
    };


    const handleGenerateRecord = async (e, forceRefresh = false) => {
        if (e) {
            e.preventDefault();
        }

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
                subjectName: subjectName.trim(),
                forceRefresh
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

            // Create download anchor and trigger download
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
        <div className="student-standalone-layout">
            {toast.message && (
                <Toast
                    type={toast.type}
                    message={toast.message}
                    onClose={() => setToast({ type: "", message: "" })}
                />
            )}

            {/* Student Top Navigation Bar */}
            <header className="student-navbar">
                <div className="student-navbar-brand">
                    <div className="brand-logo">
                        <FlaskConical className="brand-icon" size={24} />
                    </div>
                    <div>
                        <h1 className="student-nav-title">RecordX</h1>
                        <span className="student-nav-tagline">Laboratory Records</span>
                    </div>
                </div>

                <div className="student-navbar-actions">
                    <ThemeToggle />
                    {savedStudentUser && (
                        <div
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "6px 12px",
                                borderRadius: "20px",
                                background: "var(--card-bg, rgba(255, 255, 255, 0.8))",
                                border: "1px solid var(--border-color, #e2e8f0)",
                                fontSize: "13px",
                                fontWeight: "600",
                                color: "var(--text-primary, #1e293b)"
                            }}
                            title={`Logged in as ${savedStudentUser.email || savedStudentUser.studentName}`}
                        >
                            <User size={14} style={{ color: "#4f46e5" }} />
                            <span>{savedStudentUser.studentName || savedStudentUser.registerNumber}</span>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="btn btn-outline"
                        style={{
                            padding: "6px 14px",
                            fontSize: "13px",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            cursor: "pointer"
                        }}
                        title="Sign out of student account"
                    >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                    </button>
                </div>
            </header>

            <main className="student-main-content">
                <div className="student-page-container">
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

                                    <div className="form-group span-2">
                                        <div className="label-with-badge">
                                            <label>
                                                <BookOpen size={14} className="input-icon" /> Select Subject from Catalog *
                                            </label>
                                            {selectedSubjectId && (
                                                <span className="badge-selected-subject">
                                                    ✓ Details Auto-filled
                                                </span>
                                            )}
                                        </div>
                                        <SubjectSelectDropdown
                                            subjects={subjectList}
                                            selectedSubjectId={selectedSubjectId}
                                            isLoading={isLoadingSubjects}
                                            onSelectSubject={handleSubjectSelect}
                                        />
                                        <span className="input-hint">Selecting a subject automatically sets the Subject Code and Subject Name below</span>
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

                                <div className="form-submit-row dual-action-row">
                                    <button
                                        type="button"
                                        className="btn btn-outline btn-lg"
                                        disabled={isGenerating}
                                        onClick={() => handleGenerateRecord(null, true)}
                                        title="Fetch the latest public repositories from GitHub and regenerate the record"
                                    >
                                        <RefreshCw size={18} />
                                        <span>Refresh GitHub & Regenerate</span>
                                    </button>

                                    <button
                                        type="submit"
                                        className="btn btn-primary btn-lg btn-generate-sync"
                                        disabled={isGenerating}
                                        title="Scan GitHub repositories, match experiments and generate preview"
                                    >
                                        {isGenerating ? (
                                            <>
                                                <RefreshCw className="animate-spin" size={18} />
                                                <span>Generating Record...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles size={18} />
                                                <span>Generate & Sync GitHub</span>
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
            </main>
        </div>
    );
}
