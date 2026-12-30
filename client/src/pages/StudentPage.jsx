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
    Unlink,
    Copy,
    Check,
    BookPlus,
    Users
} from "lucide-react";
import RecordPreview from "../components/RecordPreview";
import SubjectSelectDropdown from "../components/SubjectSelectDropdown";
import Toast from "../components/Toast";
import ThemeToggle from "../components/ThemeToggle";
import ReportBugButton from "../components/ReportBugButton";
import WorkflowStepper from "../components/WorkflowStepper";
import SubjectRequestModal from "../components/SubjectRequestModal";
import DeveloperProfile from "../components/DeveloperProfile";
import StudentProfilePanel from "../components/StudentProfilePanel";
import FriendRecordPanel from "../components/FriendRecordPanel";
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
    account_limit_reached: "You can connect up to 5 GitHub accounts per student profile.",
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
    const [githubAccounts, setGithubAccounts] = useState(
        () => (Array.isArray(savedStudentUser?.githubAccounts) ? savedStudentUser.githubAccounts : [])
    );
    const [maxGitHubAccounts, setMaxGitHubAccounts] = useState(5);
    const [isConnectingGitHub, setIsConnectingGitHub] = useState(false);
    const [isGeneratingCopyLink, setIsGeneratingCopyLink] = useState(false);
    const [copyLinkData, setCopyLinkData] = useState(null); // { url, expiresAt, initialIds }
    const [linkCopied, setLinkCopied] = useState(false);
    const [busyAccountId, setBusyAccountId] = useState(null);
    const [selectedSubjectId, setSelectedSubjectId] = useState("");
    const [subjectCode, setSubjectCode] = useState("");
    const [subjectName, setSubjectName] = useState("");

    const [subjectList, setSubjectList] = useState([]);
    const [isLoadingSubjects, setIsLoadingSubjects] = useState(false);

    const [showSubjectRequestModal, setShowSubjectRequestModal] = useState(false);
    const [mySubjectRequests, setMySubjectRequests] = useState([]);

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

    const applyGitHubStatus = useCallback((status) => {
        const accounts = Array.isArray(status?.accounts) ? status.accounts : [];
        const connected = Boolean(status?.connected) || accounts.length > 0;
        const primary = accounts.find((acc) => acc.isPrimary) || accounts[0] || null;
        const verifiedUsername = primary?.username || status?.username || "";

        setGithubConnected(connected);
        setGithubAccounts(accounts);
        if (typeof status?.maxAccounts === "number") {
            setMaxGitHubAccounts(status.maxAccounts);
        }
        if (verifiedUsername) {
            setGithubUsername(verifiedUsername);
        }
        syncStoredStudent({
            githubConnected: connected,
            githubConnectedAt: primary?.connectedAt || status?.connectedAt || null,
            githubAccounts: accounts,
            ...(verifiedUsername ? { githubUsername: verifiedUsername } : {})
        });
    }, [syncStoredStudent]);

    const refreshGitHubStatus = useCallback(async () => {
        try {
            const status = await api.getGitHubStatus();
            applyGitHubStatus(status);
            return status;
        } catch (err) {
            console.error("Failed to fetch GitHub status:", err);
            return null;
        }
    }, [applyGitHubStatus]);

    const copyTextToClipboard = async (text) => {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return;
        }
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
    };

    const handleGenerateCopyLink = async () => {
        try {
            setIsGeneratingCopyLink(true);
            setFormError("");
            const { authorizationUrl, expiresAt } = await api.getGitHubConnectLink();
            const initialIds = githubAccounts.map((acc) => acc.githubId);
            setCopyLinkData({ url: authorizationUrl, expiresAt, initialIds });

            try {
                await copyTextToClipboard(authorizationUrl);
                setLinkCopied(true);
                showToast(
                    "success",
                    "One-time link copied! Paste it into the browser tab signed into your other GitHub account."
                );
                setTimeout(() => setLinkCopied(false), 3000);
            } catch {
                setLinkCopied(false);
                showToast("success", "Connect link generated. Copy it from the box below.");
            }
        } catch (err) {
            console.error("Generate GitHub copy link error:", err);
            showToast("error", err.message || "Unable to generate connect link.");
        } finally {
            setIsGeneratingCopyLink(false);
        }
    };

    const handleRecopyLink = async () => {
        if (!copyLinkData?.url) return;
        try {
            await copyTextToClipboard(copyLinkData.url);
            setLinkCopied(true);
            showToast("success", "Connect link copied to clipboard.");
            setTimeout(() => setLinkCopied(false), 3000);
        } catch {
            showToast("error", "Clipboard access blocked. Please select and copy the link manually.");
        }
    };

    // Auto-refresh connected GitHub accounts when user switches back from another browser tab/profile.
    useEffect(() => {
        if (!copyLinkData) return;

        let cancelled = false;
        const checkLinkedAccount = async () => {
            const status = await refreshGitHubStatus();
            if (cancelled || !status) return;
            const currentAccounts = Array.isArray(status.accounts) ? status.accounts : [];
            const newlyAdded = currentAccounts.find(
                (acc) => !copyLinkData.initialIds.includes(acc.githubId)
            );
            if (newlyAdded) {
                setCopyLinkData(null);
                showToast(
                    "success",
                    `GitHub account @${newlyAdded.username} connected successfully!`
                );
            }
        };

        const onFocus = () => checkLinkedAccount();
        const onVisibility = () => {
            if (document.visibilityState === "visible") {
                checkLinkedAccount();
            }
        };

        window.addEventListener("focus", onFocus);
        document.addEventListener("visibilitychange", onVisibility);
        return () => {
            cancelled = true;
            window.removeEventListener("focus", onFocus);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [copyLinkData, refreshGitHubStatus, showToast]);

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

    const handleSetPrimaryAccount = async (githubId) => {
        try {
            setBusyAccountId(githubId);
            const updatedStatus = await api.setPrimaryGitHubAccount(githubId);
            applyGitHubStatus(updatedStatus);
            const target = (updatedStatus?.accounts || []).find((a) => a.githubId === githubId);
            showToast(
                "success",
                target ? `Primary GitHub account switched to @${target.username}.` : "Primary account updated."
            );
        } catch (err) {
            console.error("Set primary GitHub error:", err);
            showToast("error", err.message || "Unable to update primary GitHub account.");
        } finally {
            setBusyAccountId(null);
        }
    };

    const handleRemoveGitHubAccount = async (account) => {
        try {
            setBusyAccountId(account.githubId);
            const updatedStatus = await api.removeGitHubAccount(account.githubId);
            applyGitHubStatus(updatedStatus);
            showToast("success", `Disconnected @${account.username}.`);
        } catch (err) {
            console.error("Remove GitHub account error:", err);
            showToast("error", err.message || "Unable to disconnect GitHub account.");
        } finally {
            setBusyAccountId(null);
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

    const loadMySubjectRequests = useCallback(async () => {
        try {
            const requests = await api.getMySubjectRequests();
            setMySubjectRequests(requests);
        } catch (err) {
            console.error("Error fetching subject requests:", err);
        }
    }, []);

    const handleSubmitSubjectRequest = async (payload) => {
        const created = await api.createSubjectRequest(payload);
        setMySubjectRequests((prev) => [created, ...prev]);
        showToast("success", `Request for ${created.subjectCode} sent to administrator.`);
    };

    useEffect(() => {
        loadSubjects();
        refreshGitHubStatus();
        loadMySubjectRequests();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const githubParam = searchParams.get("github");
        if (!githubParam) return;

        if (githubParam === "connected") {
            const linkedAccount = searchParams.get("account");
            refreshGitHubStatus().then((status) => {
                const handle = linkedAccount
                    ? `@${linkedAccount}`
                    : status?.username
                      ? `@${status.username}`
                      : "your account";
                showToast(
                    "success",
                    `GitHub account connected (${handle}). Public repositories from all connected accounts will be synced.`
                );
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
            syncStoredStudent({
                studentName: recordData?.student?.studentName || studentName.trim(),
                registerNumber: recordData?.student?.registerNumber || registerNumber.trim(),
                githubUsername: recordData?.student?.githubUsername || githubUsername.trim()
            });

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
    const displayReg = savedStudentUser?.registerNumber || registerNumber || savedStudentUser?.email || "Student Account";

    return (
        <div className="app-container">
            <a href="#student-main-content" className="skip-link">
                Skip to main content
            </a>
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
                        className={`nav-item ${activeSection === "profile" ? "active" : ""}`}
                        onClick={() => navigateToSection("profile", "student-profile-section")}
                    >
                        <span className="nav-item-main">
                            <User size={16} />
                            <span>Student Information</span>
                        </span>
                    </button>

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

                    <button
                        type="button"
                        className={`nav-item ${activeSection === "friend" ? "active" : ""}`}
                        onClick={() => navigateToSection("friend", "friend-record-section")}
                    >
                        <span className="nav-item-main">
                            <Users size={16} />
                            <span>Generate for Friend</span>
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

                    <DeveloperProfile variant="sidebar" />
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
                        <ReportBugButton
                            role="student"
                            reporterName={displayName}
                            reporterEmail={savedStudentUser?.email || ""}
                            subjectCode={subjectCode}
                        />
                        <ThemeToggle />
                    </div>
                </header>

                <main id="student-main-content" className="app-content" tabIndex={-1}>
                    {/* End-to-End Student Workflow Stepper */}
                    <WorkflowStepper
                        steps={[
                            {
                                id: "setup",
                                label: "Configure & Connect",
                                meta: githubConnected
                                    ? `${githubAccounts.length} GitHub linked`
                                    : subjectCode || "Choose subject",
                                status: generatedRecord
                                    ? "complete"
                                    : "current",
                                onClick: () => navigateToSection("setup", "student-setup-section")
                            },
                            {
                                id: "match",
                                label: "Match Repositories",
                                meta: generatedRecord
                                    ? `${matchedExperiments}/${totalExperiments} matched`
                                    : "Pending sync",
                                status: !generatedRecord
                                    ? "upcoming"
                                    : unmatchedExperiments === 0
                                      ? "complete"
                                      : "current",
                                disabled: !generatedRecord,
                                onClick: () => navigateToSection("preview", "record-preview-section")
                            },
                            {
                                id: "review",
                                label: "Review & Edit",
                                meta: generatedRecord ? "Editor · JSON · Sheet" : "Waiting",
                                status: !generatedRecord
                                    ? "upcoming"
                                    : isDeclarationApproved
                                      ? "complete"
                                      : "current",
                                disabled: !generatedRecord,
                                onClick: () => navigateToSection("preview", "record-preview-section")
                            },
                            {
                                id: "export",
                                label: "Approve & Export PDF",
                                meta: isDeclarationApproved ? "Ready to download" : "Declaration required",
                                status: !generatedRecord
                                    ? "upcoming"
                                    : isDeclarationApproved
                                      ? "current"
                                      : "upcoming",
                                disabled: !generatedRecord,
                                onClick: () => navigateToSection("declaration", "record-declaration-section")
                            }
                        ]}
                    />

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

                    {/* Student Information / Editable Profile */}
                    <StudentProfilePanel
                        onProfileSaved={(saved) => {
                            if (!saved) return;
                            if (saved.studentName) setStudentName(saved.studentName);
                            if (saved.registerNumber) setRegisterNumber(saved.registerNumber);
                            if (saved.githubUsername !== undefined) {
                                setGithubUsername(saved.githubUsername || "");
                            }
                            syncStoredStudent({
                                studentName: saved.studentName,
                                registerNumber: saved.registerNumber,
                                githubUsername: saved.githubUsername,
                                department: saved.department,
                                year: saved.year,
                                phone: saved.phone
                            });
                        }}
                    />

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
                            <div className="modal-footer-group">
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setShowSubjectRequestModal(true)}
                                    title="Request a missing subject or propose experiments and GitHub links"
                                >
                                    <BookPlus size={14} />
                                    <span>
                                        Request Subject
                                        {mySubjectRequests.some((r) => r.status === "pending")
                                            ? ` (${mySubjectRequests.filter((r) => r.status === "pending").length})`
                                            : ""}
                                    </span>
                                </button>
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
                        </div>

                        <form onSubmit={handleGenerateRecord} className="panel-body" noValidate>
                            {/* GitHub OAuth Multi-Account Connection Bar */}
                            <div
                                className={`github-connect-bar ${githubConnected ? "connected" : ""}`}
                                aria-label="Connected GitHub accounts"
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
                                                    ? `${githubAccounts.length} GitHub ${
                                                          githubAccounts.length === 1 ? "account" : "accounts"
                                                      } connected`
                                                    : "Connect your GitHub accounts"}
                                            </span>
                                            {githubConnected ? (
                                                <span className="status-badge-success tabular-nums">
                                                    {githubAccounts.length} / {maxGitHubAccounts}
                                                </span>
                                            ) : (
                                                <span className="status-badge-warning">
                                                    Not connected
                                                </span>
                                            )}
                                        </div>
                                        <p className="github-connect-desc">
                                            {githubConnected
                                                ? "Public repositories from all connected accounts are combined when matching experiments."
                                                : "Authorize read-only access to fetch public repositories from one or more GitHub accounts."}
                                        </p>
                                    </div>
                                </div>

                                <div className="github-connect-actions">
                                    {githubAccounts.length < maxGitHubAccounts && (
                                        <>
                                            <button
                                                type="button"
                                                className="btn btn-secondary btn-sm"
                                                onClick={handleGenerateCopyLink}
                                                disabled={isGeneratingCopyLink || isConnectingGitHub || Boolean(busyAccountId)}
                                                title="Generate a one-time link to paste into another browser tab or profile"
                                            >
                                                {isGeneratingCopyLink ? (
                                                    <>
                                                        <RefreshCw size={14} className="animate-spin" />
                                                        <span>Creating link...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Copy size={14} />
                                                        <span>Copy link</span>
                                                    </>
                                                )}
                                            </button>

                                            <button
                                                type="button"
                                                className={`btn btn-sm ${githubConnected ? "btn-secondary" : "btn-primary"}`}
                                                onClick={handleConnectGitHub}
                                                disabled={isConnectingGitHub || isGeneratingCopyLink || Boolean(busyAccountId)}
                                            >
                                                {isConnectingGitHub ? (
                                                    <>
                                                        <RefreshCw size={14} className="animate-spin" />
                                                        <span>Redirecting...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Link2 size={14} />
                                                        <span>
                                                            {githubConnected ? "Add another account" : "Connect GitHub"}
                                                        </span>
                                                    </>
                                                )}
                                            </button>
                                        </>
                                    )}
                                </div>

                                {copyLinkData && (
                                    <div className="github-copylink-box" role="status" aria-live="polite">
                                        <div className="github-copylink-row">
                                            <input
                                                type="text"
                                                className="github-copylink-input"
                                                value={copyLinkData.url}
                                                readOnly
                                                onFocus={(e) => e.target.select()}
                                                aria-label="One-time GitHub connect link"
                                            />
                                            <button
                                                type="button"
                                                className="btn btn-primary btn-xs"
                                                onClick={handleRecopyLink}
                                            >
                                                {linkCopied ? <Check size={12} /> : <Copy size={12} />}
                                                <span>{linkCopied ? "Copied" : "Copy"}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-secondary btn-xs"
                                                onClick={async () => {
                                                    const status = await refreshGitHubStatus();
                                                    const currentAccounts = Array.isArray(status?.accounts) ? status.accounts : [];
                                                    const newlyAdded = currentAccounts.find(
                                                        (acc) => !copyLinkData.initialIds.includes(acc.githubId)
                                                    );
                                                    if (newlyAdded) {
                                                        setCopyLinkData(null);
                                                        showToast("success", `GitHub account @${newlyAdded.username} connected!`);
                                                    } else {
                                                        showToast("error", "No new GitHub account detected yet. Complete authorization in the other tab first.");
                                                    }
                                                }}
                                            >
                                                <RefreshCw size={12} />
                                                <span>Check status</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-ghost btn-xs"
                                                onClick={() => setCopyLinkData(null)}
                                                aria-label="Dismiss connect link"
                                            >
                                                <X size={13} />
                                            </button>
                                        </div>
                                        <p className="github-copylink-hint">
                                            Paste this one-time link into the browser tab, profile, or incognito window signed into your other GitHub account. Expires in 10 minutes — this dashboard refreshes automatically when you switch back.
                                        </p>
                                    </div>
                                )}

                                {githubAccounts.length > 0 && (
                                    <div className="github-accounts-list">
                                        {githubAccounts.map((acc) => {
                                            const isBusy = busyAccountId === acc.githubId;
                                            return (
                                                <div key={acc.githubId} className="github-account-row">
                                                    <div className="github-account-meta">
                                                        {acc.avatarUrl && (
                                                            <img
                                                                src={acc.avatarUrl}
                                                                alt=""
                                                                className="github-account-avatar"
                                                            />
                                                        )}
                                                        <span className="github-account-handle">
                                                            @{acc.username}
                                                        </span>
                                                        {acc.isPrimary && (
                                                            <span className="badge badge-primary">Primary</span>
                                                        )}
                                                        {acc.connectedAt && (
                                                            <span className="github-account-date">
                                                                Connected {new Date(acc.connectedAt).toLocaleDateString("en-GB")}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="github-account-actions">
                                                        {!acc.isPrimary && (
                                                            <button
                                                                type="button"
                                                                className="btn btn-secondary btn-xs"
                                                                onClick={() => handleSetPrimaryAccount(acc.githubId)}
                                                                disabled={isBusy || isConnectingGitHub}
                                                            >
                                                                {isBusy ? "Saving..." : "Set primary"}
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="btn btn-danger-outline btn-xs"
                                                            onClick={() => handleRemoveGitHubAccount(acc)}
                                                            disabled={isBusy || isConnectingGitHub}
                                                            aria-label={`Disconnect @${acc.username}`}
                                                        >
                                                            <Unlink size={12} />
                                                            <span>{isBusy ? "Removing..." : "Remove"}</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {githubAccounts.length < maxGitHubAccounts && (
                                            <p className="github-multi-hint">
                                                To add a different account, switch to it on github.com before clicking &ldquo;Add another account&rdquo;.
                                            </p>
                                        )}
                                    </div>
                                )}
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
                                            ? githubAccounts.length > 1
                                                ? `Primary account shown. Public repos from all ${githubAccounts.length} connected accounts are matched.`
                                                : "Primary verified GitHub account. You can add additional accounts above."
                                            : "Public repositories on this account will be matched to course experiments."}
                                    </span>
                                </div>

                                <div className="form-group">
                                    <div className="label-with-badge">
                                        <label id="subject-catalog-label" htmlFor="subject-catalog-combobox">
                                            <Search size={13} className="input-icon" /> Subject Catalog
                                        </label>
                                        {selectedSubjectId && (
                                            <span className="badge-selected-subject">Auto-filled</span>
                                        )}
                                    </div>
                                    <SubjectSelectDropdown
                                        id="subject-catalog-combobox"
                                        labelledBy="subject-catalog-label"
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

                    <FriendRecordPanel
                        subjects={subjectList}
                        githubAccounts={githubAccounts}
                        onRefreshGitHubStatus={refreshGitHubStatus}
                        onDownloadPdf={handleDownloadPdf}
                        isDownloadingPdf={isDownloadingPdf}
                        showToast={showToast}
                    />

                    <SubjectRequestModal
                        isOpen={showSubjectRequestModal}
                        onClose={() => setShowSubjectRequestModal(false)}
                        initialSubjectCode={subjectCode}
                        initialSubjectName={subjectName}
                        myRequests={mySubjectRequests}
                        onSubmitRequest={handleSubmitSubjectRequest}
                    />
                </main>
            </div>
        </div>
    );
}
