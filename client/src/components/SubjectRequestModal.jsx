import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
    BookPlus,
    X,
    Plus,
    Trash2,
    AlertCircle,
    CheckCircle2,
    Clock,
    XCircle,
    Loader2,
    Send,
    ExternalLink
} from "lucide-react";
import useDialogFocus from "../utils/useDialogFocus";

const STATUS_BADGE = {
    pending: { label: "Pending", className: "status-badge-warning", Icon: Clock },
    approved: { label: "Approved", className: "status-badge-success", Icon: CheckCircle2 },
    rejected: { label: "Rejected", className: "badge badge-neutral", Icon: XCircle }
};

export default function SubjectRequestModal({
    isOpen,
    onClose,
    initialSubjectCode = "",
    initialSubjectName = "",
    myRequests = [],
    onSubmitRequest
}) {
    const [tab, setTab] = useState("new"); // "new" | "history"
    const [subjectCode, setSubjectCode] = useState("");
    const [subjectName, setSubjectName] = useState("");
    const [notes, setNotes] = useState("");
    const [experiments, setExperiments] = useState([
        { experimentNumber: 1, experimentTitle: "", githubUrl: "" }
    ]);

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [submittedSuccess, setSubmittedSuccess] = useState(false);

    const handleClose = () => {
        if (submitting) return;
        setError("");
        setSubmittedSuccess(false);
        onClose();
    };

    const dialogRef = useDialogFocus(isOpen, handleClose, { disabled: submitting });

    useEffect(() => {
        if (isOpen) {
            setSubjectCode(initialSubjectCode || "");
            setSubjectName(initialSubjectName || "");
            setNotes("");
            setExperiments([{ experimentNumber: 1, experimentTitle: "", githubUrl: "" }]);
            setError("");
            setSubmittedSuccess(false);
            setTab("new");
        }
    }, [isOpen, initialSubjectCode, initialSubjectName]);

    if (!isOpen) return null;

    const handleAddExperimentRow = () => {
        setExperiments((prev) => {
            const nextNum =
                prev.length > 0
                    ? Math.max(...prev.map((item) => Number(item.experimentNumber) || 0)) + 1
                    : 1;
            return [...prev, { experimentNumber: nextNum, experimentTitle: "", githubUrl: "" }];
        });
    };

    const handleExperimentChange = (idx, field, value) => {
        setExperiments((prev) =>
            prev.map((item, i) =>
                i === idx
                    ? {
                          ...item,
                          [field]: field === "experimentNumber" ? Number(value) || "" : value
                      }
                    : item
            )
        );
        if (error) setError("");
    };

    const handleRemoveExperimentRow = (idx) => {
        setExperiments((prev) => prev.filter((_, i) => i !== idx));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!subjectCode.trim() || !subjectName.trim()) {
            setError("Subject code and subject name are required.");
            return;
        }

        const nonEmptyExperiments = experiments.filter(
            (item) => item.experimentTitle.trim() || item.githubUrl.trim()
        );

        for (let i = 0; i < nonEmptyExperiments.length; i++) {
            const item = nonEmptyExperiments[i];
            if (!item.experimentTitle.trim()) {
                setError(`Please enter an experiment title for row ${i + 1}.`);
                return;
            }
            if (
                item.githubUrl.trim() &&
                !/^https?:\/\/(www\.)?github\.com\/[^/]+\/[^/]+/i.test(item.githubUrl.trim())
            ) {
                setError(
                    `GitHub URL for "${item.experimentTitle.trim()}" must be a valid https://github.com/owner/repo link.`
                );
                return;
            }
        }

        try {
            setSubmitting(true);
            await onSubmitRequest({
                subjectCode: subjectCode.trim().toUpperCase(),
                subjectName: subjectName.trim(),
                notes: notes.trim(),
                experiments: nonEmptyExperiments.map((item, idx) => ({
                    experimentNumber: Number(item.experimentNumber) || idx + 1,
                    experimentTitle: item.experimentTitle.trim(),
                    githubUrl: item.githubUrl.trim()
                }))
            });
            setSubmittedSuccess(true);
            setNotes("");
            setExperiments([{ experimentNumber: 1, experimentTitle: "", githubUrl: "" }]);
        } catch (err) {
            setError(err.message || "Unable to submit subject request.");
        } finally {
            setSubmitting(false);
        }
    };

    return createPortal(
        <div
            className="modal-backdrop"
            onClick={handleClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="subject-request-title"
        >
            <div
                ref={dialogRef}
                tabIndex={-1}
                className="modal-content modal-lg"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="modal-header">
                    <div className="modal-header-title">
                        <div className="pdf-icon-badge" aria-hidden="true">
                            <BookPlus size={16} />
                        </div>
                        <div>
                            <h3 id="subject-request-title">Request Subject or Experiments</h3>
                            <span className="text-muted meta-text-xs">
                                Ask the administrator to add a missing course or include experiment titles and GitHub links.
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="modal-close"
                        onClick={handleClose}
                        disabled={submitting}
                        aria-label="Close subject request dialog"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="toolbar-row" style={{ justifyContent: "space-between" }}>
                    <div className="filter-pills" role="tablist" aria-label="Subject request views">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === "new"}
                            className={`filter-pill ${tab === "new" ? "active" : ""}`}
                            onClick={() => setTab("new")}
                        >
                            New Request
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === "history"}
                            className={`filter-pill ${tab === "history" ? "active" : ""}`}
                            onClick={() => setTab("history")}
                        >
                            My Requests ({myRequests.length})
                        </button>
                    </div>
                </div>

                {tab === "new" ? (
                    submittedSuccess ? (
                        <>
                            <div className="modal-body modal-body-centered">
                                <div className="modal-success-icon" aria-hidden="true">
                                    <CheckCircle2 size={24} />
                                </div>
                                <h4 className="table-cell-title">Request submitted</h4>
                                <p className="text-muted">
                                    Your request for <strong>{subjectCode}</strong> has been sent to the administrator for review.
                                </p>
                            </div>
                            <div className="modal-footer modal-footer-split">
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => {
                                        setSubmittedSuccess(false);
                                        setTab("history");
                                    }}
                                >
                                    View My Requests
                                </button>
                                <button type="button" className="btn btn-primary btn-sm" onClick={handleClose}>
                                    Done
                                </button>
                            </div>
                        </>
                    ) : (
                        <form onSubmit={handleSubmit} noValidate>
                            <div className="modal-body subject-request-scroll">
                                {error && (
                                    <div className="form-error" role="alert">
                                        <AlertCircle size={15} />
                                        <span>{error}</span>
                                    </div>
                                )}

                                <div className="auth-two-col">
                                    <div className="form-group">
                                        <label htmlFor="req-sub-code">Subject Code *</label>
                                        <input
                                            id="req-sub-code"
                                            type="text"
                                            className="form-control"
                                            value={subjectCode}
                                            onChange={(e) => {
                                                setSubjectCode(e.target.value);
                                                if (error) setError("");
                                            }}
                                            placeholder="e.g. 19CS502"
                                            data-autofocus
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="req-sub-name">Subject Name *</label>
                                        <input
                                            id="req-sub-name"
                                            type="text"
                                            className="form-control"
                                            value={subjectName}
                                            onChange={(e) => {
                                                setSubjectName(e.target.value);
                                                if (error) setError("");
                                            }}
                                            placeholder="e.g. Computer Networks"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-group">
                                    <div className="label-with-badge">
                                        <label>Experiments &amp; GitHub Links (optional)</label>
                                        <button
                                            type="button"
                                            className="btn btn-secondary btn-xs"
                                            onClick={handleAddExperimentRow}
                                            disabled={experiments.length >= 30}
                                        >
                                            <Plus size={12} />
                                            <span>Add Experiment</span>
                                        </button>
                                    </div>

                                    <div className="request-exp-list">
                                        {experiments.map((exp, idx) => (
                                            <div key={idx} className="request-exp-row">
                                                <input
                                                    type="number"
                                                    min="1"
                                                    className="form-control tabular-nums request-exp-num"
                                                    value={exp.experimentNumber}
                                                    onChange={(e) =>
                                                        handleExperimentChange(idx, "experimentNumber", e.target.value)
                                                    }
                                                    aria-label={`Experiment number for row ${idx + 1}`}
                                                    placeholder="#"
                                                />
                                                <input
                                                    type="text"
                                                    className="form-control"
                                                    value={exp.experimentTitle}
                                                    onChange={(e) =>
                                                        handleExperimentChange(idx, "experimentTitle", e.target.value)
                                                    }
                                                    aria-label={`Experiment title for row ${idx + 1}`}
                                                    placeholder="Experiment title"
                                                />
                                                <input
                                                    type="url"
                                                    className="form-control"
                                                    value={exp.githubUrl}
                                                    onChange={(e) =>
                                                        handleExperimentChange(idx, "githubUrl", e.target.value)
                                                    }
                                                    aria-label={`GitHub URL for row ${idx + 1}`}
                                                    placeholder="https://github.com/user/repo (optional)"
                                                />
                                                {experiments.length > 1 && (
                                                    <button
                                                        type="button"
                                                        className="btn-icon danger"
                                                        onClick={() => handleRemoveExperimentRow(idx)}
                                                        aria-label={`Remove experiment row ${idx + 1}`}
                                                        title="Remove row"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                    <span className="input-hint">
                                        Provide experiment titles and GitHub repository URLs if you want them added directly to the subject catalog.
                                    </span>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="req-notes">Additional Notes (optional)</label>
                                    <textarea
                                        id="req-notes"
                                        className="form-control report-bug-textarea"
                                        rows={2}
                                        maxLength={1000}
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        placeholder="Semester, department, or any details for the admin..."
                                    />
                                </div>
                            </div>

                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={handleClose}
                                    disabled={submitting}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary btn-sm"
                                    disabled={submitting}
                                >
                                    {submitting ? (
                                        <>
                                            <Loader2 size={14} className="animate-spin" />
                                            <span>Submitting...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Send size={14} />
                                            <span>Submit Request</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    )
                ) : (
                    <>
                        <div className="modal-body subject-request-scroll">
                            {myRequests.length === 0 ? (
                                <p className="text-muted" style={{ textAlign: "center", padding: "1.5rem 0" }}>
                                    You haven&apos;t submitted any subject requests yet.
                                </p>
                            ) : (
                                <div className="request-history-list">
                                    {myRequests.map((reqItem) => {
                                        const meta = STATUS_BADGE[reqItem.status] || STATUS_BADGE.pending;
                                        const StatusIcon = meta.Icon;
                                        return (
                                            <div key={reqItem._id} className="request-history-card">
                                                <div className="request-history-top">
                                                    <div className="modal-footer-group">
                                                        <span className="badge-code">{reqItem.subjectCode}</span>
                                                        <strong className="table-cell-title">{reqItem.subjectName}</strong>
                                                    </div>
                                                    <span className={meta.className}>
                                                        <StatusIcon size={12} />
                                                        <span>{meta.label}</span>
                                                    </span>
                                                </div>

                                                {reqItem.experiments?.length > 0 && (
                                                    <ul className="request-exp-summary">
                                                        {reqItem.experiments.map((exp, idx) => (
                                                            <li key={idx}>
                                                                <span className="tabular-nums">#{exp.experimentNumber}</span>{" "}
                                                                <span>{exp.experimentTitle}</span>
                                                                {exp.githubUrl && (
                                                                    <a
                                                                        href={exp.githubUrl}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="table-link"
                                                                    >
                                                                        <ExternalLink size={11} />
                                                                        <span>Repo</span>
                                                                    </a>
                                                                )}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                )}

                                                {reqItem.adminNote && (
                                                    <p className="input-hint" style={{ marginTop: "0.35rem" }}>
                                                        <strong>Admin note:</strong> {reqItem.adminNote}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab("new")}>
                                New Request
                            </button>
                            <button type="button" className="btn btn-primary btn-sm" onClick={handleClose}>
                                Close
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>,
        document.body
    );
}
