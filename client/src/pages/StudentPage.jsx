import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    FileText,
    BookOpen,
    User,
    Hash,
    GitBranch,
    AlertCircle,
    RefreshCw,
    FlaskConical,
    LogOut,
    LayoutDashboard,
    ShieldCheck,
    CheckCircle2,
    Menu,
    X,
    Search,
    Link2,
    Unlink
} from "lucide-react";
import RecordPreview from "../components/RecordPreview";
import SubjectSelectDropdown from "../components/SubjectSelectDropdown";
import Toast from "../components/Toast";
import ThemeToggle from "../components/ThemeToggle";
import * as api from "../services/api";

function getInitials(name, fallback = "ST") {
    if (!name || !name.trim()) return fallback;
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const OAUTH_ERROR_MESSAGES = {
    access_denied: "GitHub authorization was cancelled.",
    invalid_state: "GitHub authorization expired or was already used. Please try again.",
    invalid_request: "Invalid GitHub callback parameters. Please try connecting again.",
    already_linked: "This GitHub account is already linked to another RecordX student account.",
    token_exchange_failed: "Unable to complete GitHub authorization. Please try again.",
    profile_fetch_failed: "Connected to GitHub, but failed to read your profile.",
    not_configured: "GitHub OAuth is not configured on the server.",
    oauth_failed: "GitHub connection failed. Please try again.",
    callback_failed: "Something went wrong while connecting GitHub. Please try again."
};

export default function StudentPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [savedStudentUser, setSavedStudentUser] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("recordx_student_user") || "null");
        } catch {
            return null;
        }
    });

    const [activeSection, setActiveSection] = useState("setup");
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    const [githubConnected, setGithubConnected] = useState(
        () => Boolean(savedStudentUser?.githubConnected)
    );
    const [githubConnectedAt, setGithubConnectedAt] = useState(
        () => savedStudentUser?.githubConnectedAt || null
    );
    const [isConnectingGitHub, setIsConnectingGitHub] = useState(false);
    const [isDisconnectingGitHub, setIsDisconnectingGitHub] = useState(false);
    const [selectedSubjectId, setSelectedSubjectId] = useState("");
    const [subjectCode, setSubjectCode] = useState("");
    const [subjectName, setSubjectName] = useState("");

    const [subjectList, setSubjectList] = useState([]);
    const [isLoadingSubjects, setIsLoadingSubjects] = useState(false);

    const [isGenerating, setIsGenerating] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const [generatedRecord, setGeneratedRecord] = useState(null);
    const [availableRepositories, setAvailableRepositories] = useState([]);
    const [isLoadingRepositories, setIsLoadingRepositories] = useState(false);

    const [formError, setFormError] = useState("");
    const [toast, setToast] = useState({ type: "", message: "" });

    const showToast = useCallback((type, message) => {
        setToast({ type, message });
        setTimeout(() => {
            setToast({ type: "", message: "" });
        }, 5000);
    }, []);

    const syncStoredStudent = useCallback((updates) => {
        setSavedStudentUser((prev) => {
            const next = { ...(prev || {}), ...updates };
            try {
                localStorage.setItem("recordx_student_user", JSON.stringify(next));
            } catch {
                // Ignore storage write errors
            }
            return next;
        });
    }, []);

    const refreshGitHubStatus = useCallback(async () => {
        try {
            const status = await api.getGitHubStatus();
            const connected = Boolean(status?.connected);
            const verifiedUsername = status?.username || "";
            setGithubConnected(connected);
            setGithubConnectedAt(status?.connectedAt || null);
            if (verifiedUsername) {
                setGithubUsername(verifiedUsername);
            }
            syncStoredStudent({
                githubConnected: connected,
                githubConnectedAt: status?.connectedAt || null,
                ...(verifiedUsername ? { githubUsername: verifiedUsername } : {})
            });
            return status;
        } catch (err) {
            console.error("Failed to fetch GitHub status:", err);
            return null;
        }
    }, [syncStoredStudent]);

    const handleConnectGitHub = async () => {
        try {
            setIsConnectingGitHub(true);
            setFormError("");
            const authorizationUrl = await api.getGitHubConnectUrl();
            window.location.href = authorizationUrl;
        } catch (err) {
            console.error("GitHub connect error:", err);
            showToast("error", err.message || "Unable to connect GitHub account.");
            setIsConnectingGitHub(false);
        }
    };

    const handleDisconnectGitHub = async () => {
        try {
            setIsDisconnectingGitHub(true);
            await api.disconnectGitHub();
            setGithubConnected(false);
            setGithubConnectedAt(null);
            syncStoredStudent({ githubConnected: false, githubConnectedAt: null });
            showToast("success", "GitHub account disconnected.");
        } catch (err) {
            console.error("GitHub disconnect error:", err);
            showToast("error", err.message || "Unable to disconnect GitHub account.");
        } finally {
            setIsDisconnectingGitHub(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem("recordx_student_token");
        localStorage.removeItem("recordx_student_user");
        navigate("/", { replace: true });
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

    useEffect(() => {
        loadSubjects();
        refreshGitHubStatus();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const githubParam = searchParams.get("github");
        if (!githubParam) return;

        if (githubParam === "connected") {
            refreshGitHubStatus().then((status) => {
                const handle = status?.username ? `@${status.username}` : "your account";
                showToast("success", `GitHub account connected (${handle}). Public repositories will be synced automatically.`);
            });
        } else if (githubParam === "error") {
            const reason = searchParams.get("reason") || "oauth_failed";
            showToast(
                "error",
                OAUTH_ERROR_MESSAGES[reason] || OAUTH_ERROR_MESSAGES.oauth_failed
            );
        }

        navigate("/student", { replace: true });
    }, [searchParams, navigate, refreshGitHubStatus, showToast]);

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

    const navigateToSection = (sectionId, domId) => {
        setActiveSection(sectionId);
        setMobileMenuOpen(false);
        const el = document.getElementById(domId);
        if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    };

    const handleGenerateRecord = async (e, forceRefresh = false) => {
        if (e) e.preventDefault();

        setFormError("");

        if (!registerNumber.trim()) {
            setFormError("Register number is required.");
            return;
        }
        if (!studentName.trim()) {
            setFormError("Student name is required.");
            return;
        }
        if (!githubUsername.trim()) {
            setFormError("GitHub username is required.");
            return;
        }
        if (!subjectCode.trim()) {
            setFormError("Subject code is required.");
            return;
        }
        if (!subjectName.trim()) {
            setFormError("Subject name is required.");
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

            const { record: recordData, repositories } = await api.generateRecord(payload);

            setAvailableRepositories(repositories || []);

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
            setActiveSection("preview");
            const unmatchedTotal = (initializedRecord.experiments || []).filter((exp) => !exp.matched).length;
            showToast(
                "success",
                unmatchedTotal > 0
                    ? `Record generated. ${unmatchedTotal} experiment(s) unmatched — select from your repositories below.`
                    : "Laboratory record generated with all experiments matched."
            );

            setTimeout(() => {
                const previewElement = document.getElementById("record-preview-section");
                if (previewElement) {
                    previewElement.scrollIntoView({ behavior: "smooth", block: "start" });
                }
            }, 100);
        } catch (error) {
            console.error("Generate record error:", error);
            if (error.status === 401 && /github/i.test(error.message || "")) {
                refreshGitHubStatus();
            }
            setFormError(
                error.message || "Failed to generate record. Please verify GitHub username and subject."
            );
            showToast("error", error.message || "Failed to generate record.");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleDownloadPdf = async (finalRecord) => {
        if (!finalRecord) return;

        if (finalRecord.declaration?.confirmed !== true) {
            showToast("error", "Please confirm the academic declaration before downloading the PDF.");
            return;
        }

        try {
            setIsDownloadingPdf(true);
            const blob = await api.generateRecordPdf(finalRecord);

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

            showToast("success", "Official laboratory record PDF downloaded.");
        } catch (error) {
            console.error("PDF download error:", error);
            showToast("error", error.message || "Failed to generate PDF. Please try again.");
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    const handleRefreshRepositories = useCallback(async () => {
        if (!githubConnected) {
            showToast("error", "Connect your GitHub account to refresh your repositories.");
            return;
        }
        try {
            setIsLoadingRepositories(true);
            const data = await api.getGitHubRepositories(true);
            setAvailableRepositories(Array.isArray(data.repositories) ? data.repositories : []);
            showToast("success", `Loaded ${(data.repositories || []).length} public repositories.`);
        } catch (err) {
            console.error("Failed to refresh repositories:", err);
            showToast("error", err.message || "Unable to refresh repositories.");
        } finally {
            setIsLoadingRepositories(false);
        }
    }, [githubConnected, showToast]);

    const handleReset = () => {
        setGeneratedRecord(null);
        setAvailableRepositories([]);
        setActiveSection("setup");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const totalExperiments = generatedRecord?.experiments?.length || 0;
    const matchedExperiments = (generatedRecord?.experiments || []).filter((e) => e.matched).length;
    const unmatchedExperiments = totalExperiments - matchedExperiments;
    const matchPercentage =
        totalExperiments > 0 ? Math.round((matchedExperiments / totalExperiments) * 100) : 0;
    const isDeclarationApproved = Boolean(generatedRecord?.declaration?.confirmed);

    const displayName = savedStudentUser?.studentName || studentName || "Student";
    const displayReg = savedStudentUser?.registerNumber || registerNumber || "Student Account";

    return (
        <div className="app-container">
            {toast.message && (
                <Toast
                    type={toast.type}
                    message={toast.message}
                    onClose={() => setToast({ type: "", message: "" })}
                />
            )}

            <div
                className={`sidebar-overlay ${mobileMenuOpen ? "open" : ""}`}
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
            />

            {/* Structured Student Sidebar */}
            <aside className={`sidebar ${mobileMenuOpen ? "open" : ""}`} aria-label="Student navigation">
                <div className="sidebar-brand">
                    <div className="sidebar-brand-link">
                        <div className="brand-logo" aria-hidden="true">
                            <FlaskConical size={18} />
                        </div>
                        <div className="brand-text">
                            <h1>RecordX</h1>
                            <span className="brand-tagline">Student Portal</span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="sidebar-close-btn"
                        onClick={() => setMobileMenuOpen(false)}
                        aria-label="Close navigation menu"
                    >
                        <X size={18} />
                    </button>
                </div>

                <nav className="sidebar-nav">
                    <div className="nav-section-title">Workspace</div>
                    <button
                        type="button"
                        className={`nav-item ${activeSection === "setup" ? "active" : ""}`}
                        onClick={() => navigateToSection("setup", "student-setup-section")}
                    >
                        <span className="nav-item-main">
                            <LayoutDashboard size={16} />
                            <span>Subject &amp; Setup</span>
                        </span>
                    </button>

                    <button
                        type="button"
                        className={`nav-item ${activeSection === "preview" ? "active" : ""}`}
                        onClick={() => navigateToSection("preview", "record-preview-section")}
                        disabled={!generatedRecord}
                    >
                        <span className="nav-item-main">
                            <FileText size={16} />
                            <span>Record Preview</span>
                        </span>
                        {generatedRecord && (
                            <span className="nav-count">{totalExperiments}</span>
                        )}
                    </button>

                    <button
                        type="button"
                        className={`nav-item ${activeSection === "declaration" ? "active" : ""}`}
                        onClick={() => navigateToSection("declaration", "record-declaration-section")}
                        disabled={!generatedRecord}
                    >
                        <span className="nav-item-main">
                            <ShieldCheck size={16} />
                            <span>Declaration &amp; PDF</span>
                        </span>
                    </button>

                    {/* Active Subject & Match Progress Summary */}
                    <div className="sidebar-status-box">
                        <div className="sidebar-status-label">Active Subject</div>
                        <div className="sidebar-status-title">
                            {subjectCode ? `${subjectCode}` : "No subject selected"}
                        </div>
                        <div className="sidebar-status-sub">
                            {subjectName || "Choose a course to begin"}
                        </div>

                        {generatedRecord && (
                            <>
                                <div className="sidebar-progress-bar" aria-label="Repository matching progress">
                                    <div
                                        className="sidebar-progress-fill"
                                        style={{ width: `${matchPercentage}%` }}
                                    />
                                </div>
                                <div className="sidebar-progress-meta">
                                    <span>Repo Match</span>
                                    <span>
                                        {matchedExperiments}/{totalExperiments} ({matchPercentage}%)
                                    </span>
                                </div>
                            </>
                        )}
                    </div>
                </nav>

                <div className="sidebar-footer">
                    <div className="user-profile">
                        <div className="avatar" aria-hidden="true">
                            {getInitials(displayName)}
                        </div>
                        <div className="user-info">
                            <span className="user-name" title={displayName}>
                                {displayName}
                            </span>
                            <span className="user-role tabular-nums" title={displayReg}>
                                {displayReg}
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="sidebar-logout-btn"
                    >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                    </button>
                </div>
            </aside>

            {/* Main Content Area */}
            <div className="app-main-wrapper">
                <header className="main-header">
                    <div className="header-left">
                        <button
                            type="button"
                            className="mobile-menu-btn"
                            onClick={() => setMobileMenuOpen(true)}
                            aria-label="Open navigation menu"
                        >
                            <Menu size={18} />
                        </button>
                        <div className="header-greeting">
                            <h2>Welcome, {displayName}</h2>
                            <p>Select a subject, sync GitHub repositories, and export your laboratory record.</p>
                        </div>
                    </div>

                    <div className="header-actions">
                        <ThemeToggle />
                    </div>
                </header>

                <main className="app-content">
                    {/* Compact Status Overview Strip */}
                    <section className="summary-strip" aria-label="Record status overview">
                        <div className="summary-item">
                            <span className="summary-label">
                                <BookOpen size={13} />
                                Selected Subject
                            </span>
                            <span className="summary-value text-sm-val primary">
                                {subjectCode || "Not selected"}
                            </span>
                        </div>

                        <div className="summary-item">
                            <span className="summary-label">
                                <FileText size={13} />
                                Experiments
                            </span>
                            <span className="summary-value">
                                {generatedRecord ? totalExperiments : "—"}
                            </span>
                        </div>

                        <div className="summary-item">
                            <span className="summary-label">
                                <CheckCircle2 size={13} />
                                Repository Match
                            </span>
                            <span
                                className={`summary-value ${
                                    !generatedRecord
                                        ? ""
                                        : unmatchedExperiments === 0
                                          ? "success"
                                          : "warning"
                                }`}
                            >
                                {generatedRecord
                                    ? `${matchedExperiments} / ${totalExperiments}`
                                    : "Pending sync"}
                            </span>
                        </div>

                        <div className="summary-item">
                            <span className="summary-label">
                                <ShieldCheck size={13} />
                                PDF Export
                            </span>
                            <span
                                className={`summary-value text-sm-val ${
                                    isDeclarationApproved ? "success" : ""
                                }`}
                            >
                                {!generatedRecord
                                    ? "Not generated"
                                    : isDeclarationApproved
                                      ? "Ready to download"
                                      : "Approval required"}
                            </span>
                        </div>
                    </section>

                    {/* Step 1: Subject & Student Configuration */}
                    <section id="student-setup-section" className="panel">
                        <div className="panel-header">
                            <div className="panel-header-info">
                                <h3>
                                    <BookOpen size={17} className="text-primary" />
                                    <span>Student &amp; Subject Configuration</span>
                                </h3>
                                <p>
                                    Verify your student credentials and choose a subject to match against public GitHub repositories.
                                </p>
                            </div>
                            {generatedRecord && (
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={handleReset}
                                >
                                    <RefreshCw size={14} />
                                    <span>New Record</span>
                                </button>
                            )}
                        </div>

                        <form onSubmit={handleGenerateRecord} className="panel-body" noValidate>
                            {/* GitHub OAuth Connection Bar */}
                            <div
                                className={`github-connect-bar ${githubConnected ? "connected" : ""}`}
                                aria-label="GitHub account connection"
                            >
                                <div className="github-connect-info">
                                    <div className="github-connect-icon" aria-hidden="true">
                                        {githubConnected ? (
                                            <CheckCircle2 size={17} />
                                        ) : (
                                            <GitBranch size={17} />
                                        )}
                                    </div>
                                    <div>
                                        <div className="github-connect-title">
                                            <span>
                                                {githubConnected
                                                    ? `GitHub connected as @${githubUsername}`
                                                    : "Connect your GitHub account"}
                                            </span>
                                            {githubConnected ? (
                                                <span className="status-badge-success">
                                                    Verified
                                                </span>
                                            ) : (
                                                <span className="status-badge-warning">
                                                    Not connected
                                                </span>
                                            )}
                                        </div>
                                        <p className="github-connect-desc">
                                            {githubConnected
                                                ? `Only public repositories owned by @${githubUsername} are fetched.${
                                                      githubConnectedAt
                                                          ? ` Connected ${new Date(githubConnectedAt).toLocaleDateString("en-GB")}.`
                                                          : ""
                                                  }`
                                                : "Authorize read-only access to fetch only your public repositories with higher rate limits."}
                                        </p>
                                    </div>
                                </div>

                                <div className="github-connect-actions">
                                    {githubConnected ? (
                                        <>
                                            <button
                                                type="button"
                                                className="btn btn-secondary btn-sm"
                                                onClick={handleConnectGitHub}
                                                disabled={isConnectingGitHub || isDisconnectingGitHub}
                                            >
                                                <RefreshCw
                                                    size={14}
                                                    className={isConnectingGitHub ? "animate-spin" : ""}
                                                />
                                                <span>Reconnect</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-danger-outline btn-sm"
                                                onClick={handleDisconnectGitHub}
                                                disabled={isDisconnectingGitHub || isConnectingGitHub}
                                            >
                                                <Unlink size={14} />
                                                <span>
                                                    {isDisconnectingGitHub ? "Disconnecting..." : "Disconnect"}
                                                </span>
                                            </button>
                                        </>
                                    ) : (
                                        <button
                                            type="button"
                                            className="btn btn-primary btn-sm"
                                            onClick={handleConnectGitHub}
                                            disabled={isConnectingGitHub}
                                        >
                                            {isConnectingGitHub ? (
                                                <>
                                                    <RefreshCw size={14} className="animate-spin" />
                                                    <span>Redirecting...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Link2 size={14} />
                                                    <span>Connect GitHub</span>
                                                </>
                                            )}
                                        </button>
                                    )}
                                </div>
                            </div>

                            {formError && (
                                <div className="form-error-banner" role="alert">
                                    <AlertCircle size={16} />
                                    <span>{formError}</span>
                                </div>
                            )}

                            <div className="form-grid-student">
                                <div className="form-group">
                                    <label htmlFor="regNum">
                                        <Hash size={13} className="input-icon" /> Register Number
                                    </label>
                                    <input
                                        id="regNum"
                                        type="text"
                                        className="form-control tabular-nums"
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
                                        <User size={13} className="input-icon" /> Student Name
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
                                        placeholder="e.g. Alex Kumar"
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="ghUser">
                                        <GitBranch size={13} className="input-icon" /> GitHub Username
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
                                        readOnly={githubConnected}
                                        required
                                    />
                                    <span className="input-hint">
                                        {githubConnected
                                            ? "Locked to your verified GitHub OAuth account. Only public repositories are fetched."
                                            : "Public repositories on this account will be matched to course experiments."}
                                    </span>
                                </div>

                                <div className="form-group">
                                    <div className="label-with-badge">
                                        <label>
                                            <Search size={13} className="input-icon" /> Subject Catalog
                                        </label>
                                        {selectedSubjectId && (
                                            <span className="badge-selected-subject">Auto-filled</span>
                                        )}
                                    </div>
                                    <SubjectSelectDropdown
                                        subjects={subjectList}
                                        selectedSubjectId={selectedSubjectId}
                                        isLoading={isLoadingSubjects}
                                        onSelectSubject={handleSubjectSelect}
                                    />
                                    <span className="input-hint">
                                        Selecting a catalog entry populates the subject code and title.
                                    </span>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="subCodeInput">Subject Code</label>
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
                                    <label htmlFor="subNameInput">Subject Name</label>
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

                            <div className="form-actions-bar">
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-md"
                                    disabled={isGenerating}
                                    onClick={() => handleGenerateRecord(null, true)}
                                    title="Fetch latest public repositories from GitHub and regenerate"
                                >
                                    <RefreshCw size={15} />
                                    <span>Refresh GitHub &amp; Regenerate</span>
                                </button>

                                <button
                                    type="submit"
                                    className="btn btn-primary btn-md"
                                    disabled={isGenerating}
                                >
                                    {isGenerating ? (
                                        <>
                                            <RefreshCw className="animate-spin" size={15} />
                                            <span>Syncing repositories...</span>
                                        </>
                                    ) : (
                                        <>
                                            <GitBranch size={15} />
                                            <span>Generate &amp; Match Repositories</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </section>

                    {/* Step 2 & 3: Record Preview, Editable Experiment List & PDF Export */}
                    {generatedRecord && (
                        <div id="record-preview-section">
                            <RecordPreview
                                record={generatedRecord}
                                setRecord={setGeneratedRecord}
                                availableRepositories={availableRepositories}
                                isLoadingRepositories={isLoadingRepositories}
                                onRefreshRepositories={githubConnected ? handleRefreshRepositories : null}
                                githubUsername={githubUsername}
                                onDownloadPdf={handleDownloadPdf}
                                isDownloadingPdf={isDownloadingPdf}
                                onReset={handleReset}
                            />
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
