import React, { useEffect, useState } from "react";
import {
    Bug,
    Search,
    X,
    Trash2,
    Eye,
    RefreshCw,
    CheckCircle2,
    Clock,
    AlertCircle
} from "lucide-react";
import { ExperimentSkeleton } from "./LoadingSkeleton";
import EmptyState from "./EmptyState";

const STATUS_META = {
    open: { label: "Open", className: "status-badge-warning", Icon: AlertCircle },
    in_progress: { label: "In Progress", className: "badge badge-primary", Icon: Clock },
    resolved: { label: "Resolved", className: "status-badge-success", Icon: CheckCircle2 }
};

export default function BugReportList({
    reports = [],
    counts = { total: 0, open: 0, in_progress: 0, resolved: 0 },
    isLoading = false,
    onRefresh,
    onUpdateReport,
    onDeleteReport
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [selectedReport, setSelectedReport] = useState(null);
    const [draftStatus, setDraftStatus] = useState("open");
    const [draftNote, setDraftNote] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (!selectedReport) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape" && !isSaving) {
                setSelectedReport(null);
            }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [selectedReport, isSaving]);

    const openDetail = (report) => {
        setSelectedReport(report);
        setDraftStatus(report.status || "open");
        setDraftNote(report.adminNote || "");
    };

    const handleSaveDetail = async (e) => {
        e.preventDefault();
        if (!selectedReport) return;
        try {
            setIsSaving(true);
            const updated = await onUpdateReport(selectedReport._id, {
                status: draftStatus,
                adminNote: draftNote
            });
            if (updated) {
                setSelectedReport(updated);
            }
        } finally {
            setIsSaving(false);
        }
    };

    const filteredReports = reports.filter((report) => {
        if (statusFilter !== "all" && report.status !== statusFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
            (report.title || "").toLowerCase().includes(q) ||
            (report.description || "").toLowerCase().includes(q) ||
            (report.category || "").toLowerCase().includes(q) ||
            (report.reporterName || "").toLowerCase().includes(q) ||
            (report.reporterEmail || "").toLowerCase().includes(q) ||
            (report.subjectCode || "").toLowerCase().includes(q)
        );
    });

    return (
        <section className="panel" aria-label="Submitted bug reports">
            <div className="panel-header">
                <div className="panel-header-info">
                    <h3>
                        <Bug size={17} className="text-primary" />
                        <span>Bug Reports</span>
                    </h3>
                    <p className="tabular-nums">
                        {counts.open} open, {counts.in_progress} in progress, {counts.resolved} resolved ({counts.total} total).
                    </p>
                </div>

                {onRefresh && (
                    <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={onRefresh}
                        disabled={isLoading}
                    >
                        <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
                        <span>Refresh</span>
                    </button>
                )}
            </div>

            <div className="toolbar-row">
                <div className="search-input-wrap">
                    <Search size={14} className="search-icon" aria-hidden="true" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search bug reports, reporter, or category..."
                        aria-label="Search bug reports"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            className="search-clear-btn"
                            onClick={() => setSearchQuery("")}
                            aria-label="Clear search"
                        >
                            <X size={13} />
                        </button>
                    )}
                </div>

                <div className="filter-pills" role="group" aria-label="Filter bug reports by status">
                    <button
                        type="button"
                        className={`filter-pill ${statusFilter === "all" ? "active" : ""}`}
                        onClick={() => setStatusFilter("all")}
                    >
                        All ({counts.total})
                    </button>
                    <button
                        type="button"
                        className={`filter-pill ${statusFilter === "open" ? "active" : ""}`}
                        onClick={() => setStatusFilter("open")}
                    >
                        Open ({counts.open})
                    </button>
                    <button
                        type="button"
                        className={`filter-pill ${statusFilter === "in_progress" ? "active" : ""}`}
                        onClick={() => setStatusFilter("in_progress")}
                    >
                        In Progress ({counts.in_progress})
                    </button>
                    <button
                        type="button"
                        className={`filter-pill ${statusFilter === "resolved" ? "active" : ""}`}
                        onClick={() => setStatusFilter("resolved")}
                    >
                        Resolved ({counts.resolved})
                    </button>
                </div>
            </div>

            <div className="panel-body-flush">
                {isLoading && reports.length === 0 ? (
                    <div>
                        <ExperimentSkeleton />
                        <ExperimentSkeleton />
                        <ExperimentSkeleton />
                    </div>
                ) : reports.length === 0 ? (
                    <EmptyState
                        icon={Bug}
                        title="No bug reports"
                        description="Issues submitted via the Report Bug button will appear here for review."
                    />
                ) : filteredReports.length === 0 ? (
                    <EmptyState
                        icon={Search}
                        title="No matching bug reports"
                        description="Try adjusting your search or status filter."
                    />
                ) : (
                    <div className="table-responsive">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Report</th>
                                    <th style={{ width: "145px" }}>Category</th>
                                    <th style={{ width: "165px" }}>Reporter</th>
                                    <th style={{ width: "120px" }}>Status</th>
                                    <th style={{ width: "110px" }}>Submitted</th>
                                    <th className="col-right" style={{ width: "100px" }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredReports.map((report) => {
                                    const meta = STATUS_META[report.status] || STATUS_META.open;
                                    const StatusIcon = meta.Icon;
                                    return (
                                        <tr key={report._id}>
                                            <td>
                                                <div className="table-cell-title">{report.title}</div>
                                                <div className="table-cell-sub">{report.description}</div>
                                            </td>
                                            <td>
                                                <span className="badge badge-neutral">{report.category}</span>
                                            </td>
                                            <td>
                                                <div className="table-cell-title" style={{ fontSize: "var(--text-xs)" }}>
                                                    {report.reporterName || "Anonymous"}
                                                </div>
                                                <div className="table-cell-sub">
                                                    {report.reporterEmail || report.reporterRole || "guest"}
                                                </div>
                                            </td>
                                            <td>
                                                <span className={meta.className}>
                                                    <StatusIcon size={12} />
                                                    <span>{meta.label}</span>
                                                </span>
                                            </td>
                                            <td className="tabular-nums text-muted" style={{ fontSize: "var(--text-xs)" }}>
                                                {report.createdAt
                                                    ? new Date(report.createdAt).toLocaleDateString("en-GB")
                                                    : "—"}
                                            </td>
                                            <td className="col-right">
                                                <div className="table-actions">
                                                    <button
                                                        type="button"
                                                        className="btn-icon primary"
                                                        onClick={() => openDetail(report)}
                                                        title="View & manage report"
                                                        aria-label={`View bug report ${report.title}`}
                                                    >
                                                        <Eye size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn-icon danger"
                                                        onClick={() => onDeleteReport(report)}
                                                        title="Delete report"
                                                        aria-label={`Delete bug report ${report.title}`}
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {selectedReport && (
                <div
                    className="modal-backdrop"
                    onClick={() => !isSaving && setSelectedReport(null)}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="bug-detail-title"
                >
                    <div
                        className="modal-content"
                        style={{ maxWidth: "580px" }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <div className="modal-header-title">
                                <div className="pdf-icon-badge" aria-hidden="true">
                                    <Bug size={16} />
                                </div>
                                <div>
                                    <h3 id="bug-detail-title">{selectedReport.title}</h3>
                                    <span className="text-muted" style={{ fontSize: "var(--text-xs)" }}>
                                        {selectedReport.category} ·{" "}
                                        {selectedReport.createdAt
                                            ? new Date(selectedReport.createdAt).toLocaleString("en-GB")
                                            : "—"}
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="modal-close"
                                onClick={() => setSelectedReport(null)}
                                disabled={isSaving}
                                aria-label="Close report details"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveDetail}>
                            <div className="modal-body">
                                <div
                                    style={{
                                        whiteSpace: "pre-wrap",
                                        padding: "0.85rem 1rem",
                                        borderRadius: "var(--radius-md)",
                                        border: "1px solid var(--border-color)",
                                        background: "var(--bg-surface-subtle)",
                                        fontSize: "var(--text-sm)",
                                        lineHeight: 1.55,
                                        color: "var(--text-main)"
                                    }}
                                >
                                    {selectedReport.description}
                                </div>

                                <div
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                        gap: "0.5rem 1rem",
                                        fontSize: "var(--text-xs)",
                                        color: "var(--text-muted)"
                                    }}
                                >
                                    <div><strong>Reporter:</strong> {selectedReport.reporterName || "Anonymous"} ({selectedReport.reporterRole || "guest"})</div>
                                    <div><strong>Contact:</strong> {selectedReport.reporterEmail || "—"}</div>
                                    <div><strong>Page:</strong> {selectedReport.pagePath || "—"}</div>
                                    <div><strong>Subject:</strong> {selectedReport.subjectCode || "—"}</div>
                                    <div><strong>Theme:</strong> {selectedReport.theme || "—"}</div>
                                    <div><strong>Viewport:</strong> {selectedReport.viewport || "—"}</div>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="bug-status-select">Status</label>
                                    <select
                                        id="bug-status-select"
                                        className="form-control"
                                        value={draftStatus}
                                        onChange={(e) => setDraftStatus(e.target.value)}
                                    >
                                        <option value="open">Open</option>
                                        <option value="in_progress">In Progress</option>
                                        <option value="resolved">Resolved</option>
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="bug-admin-note">Admin Note</label>
                                    <textarea
                                        id="bug-admin-note"
                                        className="form-control report-bug-textarea"
                                        rows={3}
                                        maxLength={1000}
                                        value={draftNote}
                                        onChange={(e) => setDraftNote(e.target.value)}
                                        placeholder="Optional internal note or resolution summary..."
                                    />
                                </div>
                            </div>

                            <div className="modal-footer" style={{ justifyContent: "space-between" }}>
                                <button
                                    type="button"
                                    className="btn btn-danger-outline btn-sm"
                                    disabled={isSaving}
                                    onClick={() => {
                                        const target = selectedReport;
                                        setSelectedReport(null);
                                        onDeleteReport(target);
                                    }}
                                >
                                    <Trash2 size={14} />
                                    <span>Delete</span>
                                </button>
                                <div style={{ display: "flex", gap: "0.5rem" }}>
                                    <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        disabled={isSaving}
                                        onClick={() => setSelectedReport(null)}
                                    >
                                        Close
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-primary btn-sm"
                                        disabled={isSaving}
                                    >
                                        {isSaving ? "Saving..." : "Save Update"}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </section>
    );
}
