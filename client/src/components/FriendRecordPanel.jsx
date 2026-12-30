import React, { useEffect, useState } from "react";
import {
    Users,
    KeyRound,
    Copy,
    Check,
    RefreshCw,
    Search,
    AlertCircle,
    CheckCircle2,
    ShieldCheck,
    Clock,
    Unlink
} from "lucide-react";
import SubjectSelectDropdown from "./SubjectSelectDropdown";
import RecordPreview from "./RecordPreview";
import * as api from "../services/api";

function formatRemaining(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const secs = String(totalSec % 60).padStart(2, "0");
    return `${mins}:${secs}`;
}

export default function FriendRecordPanel({
    subjects = [],
    githubAccounts = [],
    onRefreshGitHubStatus,
    onDownloadPdf,
    isDownloadingPdf = false,
    showToast
}) {
    const [authLink, setAuthLink] = useState("");
    const [generatingLink, setGeneratingLink] = useState(false);
    const [copied, setCopied] = useState(false);
    const [refreshingStatus, setRefreshingStatus] = useState(false);
    const [statusMessage, setStatusMessage] = useState("");
    const [removingId, setRemovingId] = useState("");
    const [nowMs, setNowMs] = useState(() => Date.now());

    const [selectedSubject, setSelectedSubject] = useState(null);
    const [friendName, setFriendName] = useState("");
    const [friendRegisterNumber, setFriendRegisterNumber] = useState("");
    const [selectedAccountId, setSelectedAccountId] = useState("");
    const [manualGithubUsername, setManualGithubUsername] = useState("");

    const [friendRecord, setFriendRecord] = useState(null);
    const [friendRepos, setFriendRepos] = useState([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState("");

    const tempAccounts = githubAccounts.filter((acc) => acc.isTemporary && acc.expiresAt);

    // Live 1-second countdown for temporary friend accounts + automatic prune trigger on expiry.
    useEffect(() => {
        if (tempAccounts.length === 0) return;

        const timer = setInterval(() => {
            const current = Date.now();
            setNowMs(current);
            const anyExpired = tempAccounts.some(
                (acc) => new Date(acc.expiresAt).getTime() <= current
            );
            if (anyExpired && onRefreshGitHubStatus) {
                onRefreshGitHubStatus();
                setStatusMessage("Expired temporary friend account removed automatically for security.");
            }
        }, 1000);

        return () => clearInterval(timer);
    }, [tempAccounts, onRefreshGitHubStatus]);

    const handleCopyAuthLink = async () => {
        setError("");
        setGeneratingLink(true);
        try {
            const data = await api.getGitHubConnectLink();
            setAuthLink(data.authorizationUrl);
            try {
                await navigator.clipboard.writeText(data.authorizationUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
                showToast?.("success", "Friend's GitHub auth link copied!");
            } catch {
                showToast?.("info", "Auth link generated — copy it from the box below.");
            }
            setStatusMessage("Waiting for friend to open the one-time link and authorize GitHub...");
        } catch (err) {
            setError(err.message || "Unable to generate GitHub authentication link.");
        } finally {
            setGeneratingLink(false);
        }
    };

    const handleCopyExistingLink = async () => {
        if (!authLink) return;
        try {
            await navigator.clipboard.writeText(authLink);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            setError("Unable to copy automatically. Select and copy the link manually.");
        }
    };

    const handleCheckStatus = async () => {
        if (!onRefreshGitHubStatus) return;
        setRefreshingStatus(true);
        setError("");
        try {
            const status = await onRefreshGitHubStatus();
            const list = Array.isArray(status?.accounts) ? status.accounts : [];
            const temps = list.filter((a) => a.isTemporary);
            if (temps.length > 0) {
                setStatusMessage(
                    `Linked: ${temps.map((a) => `@${a.username}`).join(", ")} (auto-removes after 10 minutes).`
                );
                showToast?.("success", "Friend's GitHub account is linked!");
            } else {
                setStatusMessage("No temporary friend GitHub account is currently linked.");
            }
        } finally {
            setRefreshingStatus(false);
        }
    };

    const handleRemoveTempAccount = async (account) => {
        setRemovingId(account.githubId);
        setError("");
        try {
            await api.removeGitHubAccount(account.githubId);
            if (selectedAccountId === account.githubId) {
                setSelectedAccountId("");
            }
            await onRefreshGitHubStatus?.();
            setStatusMessage(`Removed @${account.username} immediately.`);
            showToast?.("success", `Removed @${account.username}.`);
        } catch (err) {
            setError(err.message || "Unable to remove temporary account.");
        } finally {
            setRemovingId("");
        }
    };

    const handleGenerateFriendRecord = async (e) => {
        e.preventDefault();
        setError("");

        const chosenAccount = githubAccounts.find((a) => a.githubId === selectedAccountId);
        const ghUsername = (chosenAccount?.username || manualGithubUsername).trim();

        if (!selectedSubject) {
            setError("Please select a subject for your friend's record.");
            return;
        }
        if (!friendName.trim()) {
            setError("Please enter your friend's full name.");
            return;
        }
        if (!friendRegisterNumber.trim()) {
            setError("Please enter your friend's register number.");
            return;
        }
        if (!ghUsername) {
            setError("Select your friend's connected GitHub account or enter their GitHub username.");
            return;
        }

        setIsGenerating(true);
        try {
            const { record, repositories } = await api.generateRecord({
                subjectCode: selectedSubject.subjectCode,
                subjectName: selectedSubject.subjectName,
                studentName: friendName.trim(),
                registerNumber: friendRegisterNumber.trim(),
                githubUsername: ghUsername,
                forFriend: true,
                accountGithubId: chosenAccount ? chosenAccount.githubId : undefined
            });
            setFriendRecord(record);
            setFriendRepos(repositories);
            showToast?.("success", `Generated record for ${friendName.trim()}.`);
        } catch (err) {
            setError(err.message || "Failed to generate record for friend.");
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="friend-panel-wrap">
            <section
                id="friend-record-section"
                className="panel admin-generator-panel"
                aria-label="Generate record for a friend"
            >
                <div className="panel-header">
                    <div className="panel-header-info">
                        <h3>
                            <Users size={17} className="text-primary" />
                            <span>Generate Record for a Friend</span>
                        </h3>
                        <p>
                            Share a one-time GitHub authentication link with your friend — your own profile stays untouched.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleCheckStatus}
                        disabled={refreshingStatus}
                    >
                        <RefreshCw size={14} className={refreshingStatus ? "animate-spin" : ""} />
                        <span>Check Status</span>
                    </button>
                </div>

                <div className="panel-body">
                    {/* Prominent GitHub Authentication Link + Live Status + 10-min Auto-Remove Security */}
                    <div className="friend-auth-box">
                        <div className="friend-auth-header">
                            <span className="friend-auth-badge">
                                <KeyRound size={15} aria-hidden="true" />
                                <span>GitHub Authentication Link</span>
                            </span>
                            <div className="friend-auth-actions">
                                <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={handleCheckStatus}
                                    disabled={refreshingStatus}
                                >
                                    <RefreshCw size={13} className={refreshingStatus ? "animate-spin" : ""} />
                                    <span>Status</span>
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={handleCopyAuthLink}
                                    disabled={generatingLink}
                                >
                                    {generatingLink ? (
                                        <>
                                            <RefreshCw size={14} className="animate-spin" />
                                            <span>Generating...</span>
                                        </>
                                    ) : copied ? (
                                        <>
                                            <Check size={14} />
                                            <span>Copied Auth Link!</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy size={14} />
                                            <span>{authLink ? "New Auth Link" : "Copy Friend's GitHub Auth Link"}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                        <p className="friend-security-note">
                            <ShieldCheck size={14} aria-hidden="true" />
                            <span>
                                <strong>Security protection:</strong> Any friend GitHub account linked with this one-time link is <strong>automatically removed after 10 minutes</strong> (encrypted token deleted from server).
                            </span>
                        </p>

                        {authLink && (
                            <div className="friend-auth-link-row">
                                <input
                                    type="text"
                                    readOnly
                                    value={authLink}
                                    className="form-control friend-auth-link-input"
                                    aria-label="One-time GitHub authentication link"
                                    onFocus={(e) => e.target.select()}
                                />
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={handleCopyExistingLink}
                                >
                                    {copied ? <Check size={14} /> : <Copy size={14} />}
                                    <span>{copied ? "Copied" : "Copy"}</span>
                                </button>
                            </div>
                        )}

                        <div className="friend-status-row" role="status" aria-live="polite">
                            <span
                                className={`badge ${tempAccounts.length > 0 ? "badge-success" : "badge-neutral"}`}
                            >
                                {tempAccounts.length > 0
                                    ? `${tempAccounts.length} Friend Linked (Temporary)`
                                    : "Not Linked"}
                            </span>
                            {statusMessage && (
                                <span className="friend-status-text">{statusMessage}</span>
                            )}
                        </div>

                        {tempAccounts.length > 0 && (
                            <div className="friend-temp-list">
                                {tempAccounts.map((acc) => {
                                    const remainingMs = new Date(acc.expiresAt).getTime() - nowMs;
                                    return (
                                        <div key={acc.githubId} className="friend-temp-item">
                                            <div className="friend-temp-info">
                                                <strong>@{acc.username}</strong>
                                                <span className="friend-countdown-badge tabular-nums">
                                                    <Clock size={12} aria-hidden="true" />
                                                    <span>Auto-removes in {formatRemaining(remainingMs)}</span>
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                className="btn btn-outline btn-xs"
                                                disabled={removingId === acc.githubId}
                                                onClick={() => handleRemoveTempAccount(acc)}
                                            >
                                                <Unlink size={12} />
                                                <span>
                                                    {removingId === acc.githubId ? "Removing..." : "Remove Now"}
                                                </span>
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {error && (
                        <div className="form-error-banner" role="alert">
                            <AlertCircle size={15} />
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleGenerateFriendRecord} noValidate>
                        <div className="form-grid">
                            <div className="form-group span-full">
                                <label id="friendSubjectLabel" htmlFor="friendSubject">
                                    Subject
                                </label>
                                <SubjectSelectDropdown
                                    id="friendSubject"
                                    labelledBy="friendSubjectLabel"
                                    subjects={subjects}
                                    selectedSubjectId={selectedSubject?._id || ""}
                                    onSelectSubject={(sub) => {
                                        setSelectedSubject(sub);
                                        if (error) setError("");
                                    }}
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="friendName">Friend&apos;s Full Name</label>
                                <input
                                    id="friendName"
                                    type="text"
                                    className="form-control"
                                    value={friendName}
                                    onChange={(e) => {
                                        setFriendName(e.target.value);
                                        if (error) setError("");
                                    }}
                                    placeholder="Enter friend's name"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="friendRegNo">Friend&apos;s Register Number</label>
                                <input
                                    id="friendRegNo"
                                    type="text"
                                    className="form-control tabular-nums"
                                    value={friendRegisterNumber}
                                    onChange={(e) => {
                                        setFriendRegisterNumber(e.target.value);
                                        if (error) setError("");
                                    }}
                                    placeholder="e.g. 212225240105"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="friendGhSelect">Friend&apos;s GitHub Account</label>
                                {githubAccounts.length > 0 ? (
                                    <select
                                        id="friendGhSelect"
                                        className="form-control"
                                        value={selectedAccountId}
                                        onChange={(e) => {
                                            setSelectedAccountId(e.target.value);
                                            if (error) setError("");
                                        }}
                                    >
                                        <option value="">Use manual username below</option>
                                        {githubAccounts.map((acc) => (
                                            <option key={acc.githubId} value={acc.githubId}>
                                                @{acc.username}
                                                {acc.isTemporary ? " (Temporary - 10m)" : acc.isPrimary ? " (Primary)" : ""}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        id="friendGhSelect"
                                        type="text"
                                        className="form-control"
                                        value={manualGithubUsername}
                                        onChange={(e) => {
                                            setManualGithubUsername(e.target.value);
                                            if (error) setError("");
                                        }}
                                        placeholder="e.g. friend-github"
                                    />
                                )}
                            </div>

                            {githubAccounts.length > 0 && !selectedAccountId && (
                                <div className="form-group span-full">
                                    <label htmlFor="friendManualGh">Manual Public GitHub Username</label>
                                    <input
                                        id="friendManualGh"
                                        type="text"
                                        className="form-control"
                                        value={manualGithubUsername}
                                        onChange={(e) => {
                                            setManualGithubUsername(e.target.value);
                                            if (error) setError("");
                                        }}
                                        placeholder="Enter friend's public GitHub username"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="form-actions-bar">
                            {friendRecord && (
                                <span className="badge badge-primary">
                                    <CheckCircle2 size={12} />
                                    <span>Friend record ready below</span>
                                </span>
                            )}
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={isGenerating}
                            >
                                {isGenerating ? (
                                    <>
                                        <RefreshCw size={15} className="animate-spin" />
                                        <span>Generating...</span>
                                    </>
                                ) : (
                                    <>
                                        <Search size={15} />
                                        <span>Generate Friend&apos;s Record</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </section>

            {friendRecord && (
                <RecordPreview
                    record={friendRecord}
                    setRecord={setFriendRecord}
                    availableRepositories={friendRepos}
                    githubUsername={
                        (
                            githubAccounts.find((a) => a.githubId === selectedAccountId)?.username ||
                            manualGithubUsername
                        ).trim()
                    }
                    onDownloadPdf={onDownloadPdf}
                    isDownloadingPdf={isDownloadingPdf}
                    onReset={() => {
                        setFriendRecord(null);
                        setFriendRepos([]);
                    }}
                />
            )}
        </div>
    );
}
