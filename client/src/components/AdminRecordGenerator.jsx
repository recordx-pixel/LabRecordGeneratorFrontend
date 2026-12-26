import React, { useEffect, useState } from "react";
import {
    FileText,
    RefreshCw,
    AlertCircle,
    Search,
    Link2,
    Unlink,
    CheckCircle2
} from "lucide-react";
import SubjectSelectDropdown from "./SubjectSelectDropdown";
import RecordPreview from "./RecordPreview";
import * as api from "../services/api";

export default function AdminRecordGenerator({ subjects = [], showToast }) {
    const [selectedSubject, setSelectedSubject] = useState(null);
    const [subjectCode, setSubjectCode] = useState("");
    const [studentName, setStudentName] = useState("");
    const [registerNumber, setRegisterNumber] = useState("");
    const [githubUsername, setGithubUsername] = useState("");
    const [generatedRecord, setGeneratedRecord] = useState(null);
    const [repositories, setRepositories] = useState([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const [error, setError] = useState("");

    // Admin GitHub OAuth connection state
    const [githubConnected, setGithubConnected] = useState(false);
    const [githubAccounts, setGithubAccounts] = useState([]);
    const [connectingGitHub, setConnectingGitHub] = useState(false);
    const [disconnectingGitHub, setDisconnectingGitHub] = useState(false);

    useEffect(() => {
        api.getGitHubStatus()
            .then((gh) => {
                setGithubConnected(Boolean(gh?.connected));
                setGithubAccounts(Array.isArray(gh?.accounts) ? gh.accounts : []);
                if (gh?.username) {
                    setGithubUsername((prev) => prev || gh.username);
                }
            })
            .catch(() => {
                // Keep disconnected state silently on initial load.
            });
    }, []);

    const handleConnectGitHub = async () => {
        setError("");
        setConnectingGitHub(true);
        try {
            const authUrl = await api.getGitHubConnectUrl("redirect");
            window.location.href = authUrl;
        } catch (err) {
            setError(err.message || "Unable to start GitHub connection.");
            setConnectingGitHub(false);
        }
    };

    const handleDisconnectGitHub = async () => {
        setDisconnectingGitHub(true);
        try {
            await api.disconnectGitHub();
            setGithubConnected(false);
            setGithubAccounts([]);
            showToast?.("success", "GitHub account disconnected.");
        } catch (err) {
            setError(err.message || "Unable to disconnect GitHub.");
        } finally {
            setDisconnectingGitHub(false);
        }
    };

    const handleGenerate = async (e) => {
        e.preventDefault();
        setError("");

        if (!subjectCode.trim()) {
            setError("Please select a subject.");
            return;
        }
        if (!studentName.trim()) {
            setError("Please enter the student's full name.");
            return;
        }
        if (!registerNumber.trim()) {
            setError("Please enter the student's register number.");
            return;
        }
        if (!githubUsername.trim()) {
            setError("Please enter a public GitHub username.");
            return;
        }

        setIsGenerating(true);
        try {
            const { record, repositories: repos } = await api.generateRecord({
                subjectCode: (selectedSubject?.subjectCode || subjectCode).trim(),
                subjectName: (selectedSubject?.subjectName || "").trim(),
                studentName: studentName.trim(),
                registerNumber: registerNumber.trim(),
                githubUsername: githubUsername.trim()
            });
            setGeneratedRecord(record);
            setRepositories(repos);
            showToast?.("success", "Laboratory record generated.");
        } catch (err) {
            setError(err.message || "Failed to generate laboratory record.");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleDownloadPdf = async (recordToExport) => {
        setIsDownloadingPdf(true);
        try {
            const blob = await api.generateRecordPdf(recordToExport);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            const safeReg = String(recordToExport?.student?.registerNumber || "record").replace(
                /[^a-z0-9_-]/gi,
                "_"
            );
            const safeCode = String(recordToExport?.subject?.subjectCode || "lab").replace(
                /[^a-z0-9_-]/gi,
                "_"
            );
            link.download = `${safeReg}_${safeCode}_Record.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            showToast?.("success", "PDF downloaded.");
        } catch (err) {
            showToast?.("error", err.message || "Failed to download PDF.");
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    const handleReset = () => {
        setGeneratedRecord(null);
        setRepositories([]);
        setError("");
    };

    const primaryAccount =
        githubAccounts.find((acc) => acc.isPrimary) || githubAccounts[0] || null;

    return (
        <div className="admin-generator-wrap">
            <section className="panel admin-generator-panel">
                <div className="panel-header">
                    <div className="panel-header-info">
                        <h3>
                            <FileText size={17} className="text-primary" />
                            <span>Generate Student Laboratory Record</span>
                        </h3>
                        <p>
                            Connect GitHub for forking/OAuth access, or enter any public GitHub username to match experiments and export PDFs.
                        </p>
                    </div>

                    <div className="form-actions">
                        {githubConnected && primaryAccount ? (
                            <>
                                <span className="badge badge-primary">
                                    <CheckCircle2 size={12} />
                                    <span>@{primaryAccount.username}</span>
                                </span>
                                <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={handleDisconnectGitHub}
                                    disabled={disconnectingGitHub}
                                >
                                    <Unlink size={14} />
                                    <span>{disconnectingGitHub ? "Disconnecting..." : "Disconnect"}</span>
                                </button>
                            </>
                        ) : (
                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={handleConnectGitHub}
                                disabled={connectingGitHub}
                            >
                                <Link2 size={14} />
                                <span>{connectingGitHub ? "Connecting..." : "Connect GitHub"}</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="panel-body">
                    {error && (
                        <div className="form-error-banner" role="alert">
                            <AlertCircle size={15} />
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleGenerate} noValidate>
                        <div className="form-grid">
                            <div className="form-group span-full">
                                <label id="adminGenSubjectLabel" htmlFor="adminGenSubject">
                                    Subject
                                </label>
                                <SubjectSelectDropdown
                                    id="adminGenSubject"
                                    labelledBy="adminGenSubjectLabel"
                                    subjects={subjects}
                                    selectedSubjectId={selectedSubject?._id || ""}
                                    onSelectSubject={(sub) => {
                                        setSelectedSubject(sub);
                                        setSubjectCode(sub?.subjectCode || "");
                                        if (error) setError("");
                                    }}
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="adminGenName">Student Name</label>
                                <input
                                    id="adminGenName"
                                    type="text"
                                    className="form-control"
                                    value={studentName}
                                    onChange={(e) => {
                                        setStudentName(e.target.value);
                                        if (error) setError("");
                                    }}
                                    placeholder="Full name"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="adminGenReg">Register Number</label>
                                <input
                                    id="adminGenReg"
                                    type="text"
                                    className="form-control tabular-nums"
                                    value={registerNumber}
                                    onChange={(e) => {
                                        setRegisterNumber(e.target.value);
                                        if (error) setError("");
                                    }}
                                    placeholder="e.g. 212225240104"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="adminGenGh">GitHub Username</label>
                                <input
                                    id="adminGenGh"
                                    type="text"
                                    className="form-control"
                                    value={githubUsername}
                                    onChange={(e) => {
                                        setGithubUsername(e.target.value);
                                        if (error) setError("");
                                    }}
                                    placeholder="e.g. octocat"
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-actions-bar">
                            {generatedRecord && (
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={handleReset}
                                    disabled={isGenerating}
                                >
                                    Clear Record
                                </button>
                            )}
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={isGenerating}
                            >
                                {isGenerating ? (
                                    <>
                                        <RefreshCw size={15} className="animate-spin" />
                                        <span>Matching Repositories...</span>
                                    </>
                                ) : (
                                    <>
                                        <Search size={15} />
                                        <span>Generate Record</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </section>

            {generatedRecord && (
                <RecordPreview
                    record={generatedRecord}
                    setRecord={setGeneratedRecord}
                    availableRepositories={repositories}
                    githubUsername={githubUsername.trim()}
                    onDownloadPdf={handleDownloadPdf}
                    isDownloadingPdf={isDownloadingPdf}
                    onReset={handleReset}
                />
            )}
        </div>
    );
}
