import React, { useEffect, useState } from "react";
import { Bug, X, AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { submitBugReport } from "../services/api";
import { useTheme } from "../context/ThemeContext";

const CATEGORIES = [
    "Authentication",
    "GitHub Connection",
    "Record Matching",
    "PDF Generation",
    "UI / Layout",
    "Other"
];

export default function ReportBugButton({
    role = "guest",
    reporterName = "",
    reporterEmail = "",
    subjectCode = "",
    className = ""
}) {
    const { theme } = useTheme();

    const [isOpen, setIsOpen] = useState(false);
    const [category, setCategory] = useState("Other");
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [contactEmail, setContactEmail] = useState(reporterEmail || "");

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [submitted, setSubmitted] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape" && !submitting) {
                setIsOpen(false);
            }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [isOpen, submitting]);

    const handleOpen = () => {
        setContactEmail(reporterEmail || "");
        setError("");
        setSubmitted(false);
        setIsOpen(true);
    };

    const handleClose = () => {
        if (submitting) return;
        setIsOpen(false);
        if (submitted) {
            setTitle("");
            setDescription("");
            setCategory("Other");
            setSubmitted(false);
        }
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (title.trim().length < 4) {
            setError("Please enter a short summary (at least 4 characters).");
            return;
        }
        if (description.trim().length < 10) {
            setError("Please describe what happened (at least 10 characters).");
            return;
        }
        if (contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
            setError("Please enter a valid contact email address.");
            return;
        }

        try {
            setSubmitting(true);
            await submitBugReport({
                title: title.trim(),
                category,
                description: description.trim(),
                reporterEmail: contactEmail.trim(),
                reporterName: reporterName || "Anonymous",
                reporterRole: role,
                pagePath: window.location.pathname,
                subjectCode: subjectCode || "",
                viewport: `${window.innerWidth}x${window.innerHeight}`,
                theme
            });
            setSubmitted(true);
        } catch (err) {
            setError(err.message || "Unable to submit bug report. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <>
            <button
                type="button"
                className={`btn btn-secondary btn-sm report-bug-trigger ${className}`}
                onClick={handleOpen}
                title="Report a bug"
                aria-label="Report a bug"
            >
                <Bug size={14} aria-hidden="true" />
                <span className="report-bug-label">Report Bug</span>
            </button>

            {isOpen && (
                <div
                    className="modal-backdrop"
                    onClick={handleClose}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="report-bug-title"
                >
                    <div
                        className="modal-content"
                        style={{ maxWidth: "520px" }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <div className="modal-header-title">
                                <div className="pdf-icon-badge" aria-hidden="true">
                                    <Bug size={16} />
                                </div>
                                <h3 id="report-bug-title">Report a Bug</h3>
                            </div>
                            <button
                                type="button"
                                className="modal-close"
                                onClick={handleClose}
                                disabled={submitting}
                                aria-label="Close bug report dialog"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {submitted ? (
                            <>
                                <div className="modal-body" style={{ textAlign: "center", padding: "2rem 1.5rem" }}>
                                    <div
                                        style={{
                                            width: "48px",
                                            height: "48px",
                                            borderRadius: "9999px",
                                            background: "var(--success-bg)",
                                            border: "1px solid var(--success-border)",
                                            color: "var(--success-text)",
                                            display: "inline-flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            margin: "0 auto 0.5rem"
                                        }}
                                    >
                                        <CheckCircle2 size={24} />
                                    </div>
                                    <h4 style={{ fontSize: "var(--text-md)", color: "var(--text-main)" }}>
                                        Sent to administrator
                                    </h4>
                                    <p style={{ fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
                                        Your bug report has been added to the admin console for review.
                                    </p>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-primary btn-sm" onClick={handleClose}>
                                        Done
                                    </button>
                                </div>
                            </>
                        ) : (
                            <form onSubmit={handleSubmit} noValidate>
                                <div className="modal-body">
                                    {error && (
                                        <div className="form-error" role="alert">
                                            <AlertCircle size={15} />
                                            <span>{error}</span>
                                        </div>
                                    )}

                                    <div className="form-group">
                                        <label htmlFor="bug-category">Category</label>
                                        <select
                                            id="bug-category"
                                            className="form-control"
                                            value={category}
                                            onChange={(e) => setCategory(e.target.value)}
                                        >
                                            {CATEGORIES.map((item) => (
                                                <option key={item} value={item}>
                                                    {item}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="bug-title">Summary</label>
                                        <input
                                            id="bug-title"
                                            type="text"
                                            className="form-control"
                                            maxLength={120}
                                            value={title}
                                            onChange={(e) => {
                                                setTitle(e.target.value);
                                                if (error) setError("");
                                            }}
                                            placeholder="e.g. GitHub callback redirects to localhost"
                                            autoFocus
                                            required
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="bug-description">What happened?</label>
                                        <textarea
                                            id="bug-description"
                                            className="form-control report-bug-textarea"
                                            rows={4}
                                            maxLength={3000}
                                            value={description}
                                            onChange={(e) => {
                                                setDescription(e.target.value);
                                                if (error) setError("");
                                            }}
                                            placeholder="Describe the steps to reproduce and any error message shown..."
                                            required
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="bug-email">Contact Email (optional)</label>
                                        <input
                                            id="bug-email"
                                            type="email"
                                            className="form-control"
                                            value={contactEmail}
                                            onChange={(e) => {
                                                setContactEmail(e.target.value);
                                                if (error) setError("");
                                            }}
                                            placeholder="you@college.edu"
                                        />
                                    </div>

                                    <p className="input-hint">
                                        Includes page path ({window.location.pathname}), theme ({theme}), and viewport size ({window.innerWidth}×{window.innerHeight}). No passwords or tokens are sent.
                                    </p>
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
                                                <span>Sending...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Send size={14} />
                                                <span>Submit Report</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
