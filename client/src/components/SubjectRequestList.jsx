import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
    BookPlus,
    Search,
    X,
    Trash2,
    Eye,
    RefreshCw,
    CheckCircle2,
    Clock,
    XCircle,
    ExternalLink
} from "lucide-react";
import { ExperimentSkeleton } from "./LoadingSkeleton";
import EmptyState from "./EmptyState";
import useDialogFocus from "../utils/useDialogFocus";

const STATUS_META = {
    pending: { label: "Pending", className: "status-badge-warning", Icon: Clock },
    approved: { label: "Approved", className: "status-badge-success", Icon: CheckCircle2 },
    rejected: { label: "Rejected", className: "badge badge-neutral", Icon: XCircle }
};

export default function SubjectRequestList({
    requests = [],
    counts = { total: 0, pending: 0, approved: 0, rejected: 0 },
    isLoading = false,
    onRefresh,
    onReviewRequest,
    onDeleteRequest
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [adminNote, setAdminNote] = useState("");
    const [addToCatalog, setAddToCatalog] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const dialogRef = useDialogFocus(
        Boolean(selectedRequest),
        () => setSelectedRequest(null),
        { disabled: isSaving }
    );

    const openDetail = (reqItem) => {
        setSelectedRequest(reqItem);
        setAdminNote(reqItem.adminNote || "");
        setAddToCatalog(true);
    };

    const handleAction = async (status) => {
        if (!selectedRequest) return;
        try {
            setIsSaving(true);
            const result = await onReviewRequest(selectedRequest._id, {
                status,
                adminNote,
                addToCatalog: status === "approved" ? addToCatalog : false
            });
            if (result?.request) {
                setSelectedRequest(result.request);
            }
        } finally {
            setIsSaving(false);
        }
    };

    const filteredRequests = requests.filter((item) => {
        if (statusFilter !== "all" && item.status !== statusFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
            (item.subjectCode || "").toLowerCase().includes(q) ||
            (item.subjectName || "").toLowerCase().includes(q) ||
            (item.studentName || "").toLowerCase().includes(q) ||
            (item.registerNumber || "").toLowerCase().includes(q)
        );
    });

    return (
        <section className="panel" aria-label="Student subject requests">
            <div className="panel-header">
                <div className="panel-header-info">
                    <h3>
                        <BookPlus size={17} className="text-primary" />
                        <span>Subject &amp; Experiment Requests</span>
                    </h3>
                    <p className="tabular-nums">
                        {counts.pending} pending, {counts.approved} approved, {counts.rejected} rejected ({counts.total} total).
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
                        placeholder="Search subject code, name, or student..."
                        aria-label="Search subject requests"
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

                <div className="filter-pills" role="group" aria-label="Filter subject requests by status">
                    <button
                        type="button"
                        className={`filter-pill ${statusFilter === "all" ? "active" : ""}`}
                        onClick={() => setStatusFilter("all")}
                    >
                        All ({counts.total})
                    </button>
                    <button
                        type="button"
                        className={`filter-pill ${statusFilter === "pending" ? "active" : ""}`}
                        onClick={() => setStatusFilter("pending")}
                    >
                        Pending ({counts.pending})
                    </button>
                    <button
                        type="button"
                        className={`filter-pill ${statusFilter === "approved" ? "active" : ""}`}
                        onClick={() => setStatusFilter("approved")}
                    >
                        Approved ({counts.approved})
                    </button>
                    <button
                        type="button"
                        className={`filter-pill ${statusFilter === "rejected" ? "active" : ""}`}
                        onClick={() => setStatusFilter("rejected")}
                    >
                        Rejected ({counts.rejected})
                    </button>
                </div>
            </div>

            <div className="panel-body-flush">
                {isLoading && requests.length === 0 ? (
                    <div>
                        <ExperimentSkeleton />
                        <ExperimentSkeleton />
                        <ExperimentSkeleton />
                    </div>
                ) : requests.length === 0 ? (
                    <EmptyState
                        icon={BookPlus}
                        title="No subject requests yet"
                        description="When students request a new subject or submit experiment titles and GitHub links, they will appear here."
                    />
                ) : filteredRequests.length === 0 ? (
                    <EmptyState
                        icon={Search}
                        title="No matching requests"
                        description="Try adjusting your search or status filter."
                    />
                ) : (
                    <div className="table-responsive">
                        <table className="data-table data-table-responsive">
                            <thead>
                                <tr>
                                    <th className="col-w-code">Code</th>
                                    <th>Subject</th>
                                    <th className="col-w-reporter">Student</th>
                                    <th className="col-w-num">Exps</th>
                                    <th className="col-w-status-sm">Status</th>
                                    <th className="col-w-date">Submitted</th>
                                    <th className="col-right col-w-actions-sm">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredRequests.map((item) => {
                                    const meta = STATUS_META[item.status] || STATUS_META.pending;
                                    const StatusIcon = meta.Icon;
                                    return (
                                        <tr key={item._id}>
                                            <td data-label="Code">
                                                <span className="badge-code">{item.subjectCode}</span>
                                            </td>
                                            <td data-label="Subject">
                                                <div className="table-cell-title">{item.subjectName}</div>
                                                {item.notes && <div className="table-cell-sub">{item.notes}</div>}
                                            </td>
                                            <td data-label="Student">
                                                <div>
                                                    <div className="table-cell-title meta-text-xs">
                                                        {item.studentName}
                                                    </div>
                                                    <div className="table-cell-sub tabular-nums">
                                                        {item.registerNumber}
                                                    </div>
                                                </div>
                                            </td>
                                            <td data-label="Experiments" className="tabular-nums">
                                                {item.experiments?.length || 0}
                                            </td>
                                            <td data-label="Status">
                                                <span className={meta.className}>
                                                    <StatusIcon size={12} />
                                                    <span>{meta.label}</span>
                                                </span>
                                            </td>
                                            <td data-label="Submitted" className="tabular-nums text-muted meta-text-xs">
                                                {item.createdAt
                                                    ? new Date(item.createdAt).toLocaleDateString("en-GB")
                                                    : "—"}
                                            </td>
                                            <td data-label="Actions" className="col-right">
                                                <div className="table-actions">
                                                    <button
                                                        type="button"
                                                        className="btn-icon primary"
                                                        onClick={() => openDetail(item)}
                                                        title="Review request"
                                                        aria-label={`Review request for ${item.subjectCode}`}
                                                    >
                                                        <Eye size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn-icon danger"
                                                        onClick={() => onDeleteRequest(item)}
                                                        title="Delete request"
                                                        aria-label={`Delete request for ${item.subjectCode}`}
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

            {selectedRequest &&
                createPortal(
                    <div
                        className="modal-backdrop"
                        onClick={() => !isSaving && setSelectedRequest(null)}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="req-detail-title"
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
                                        <h3 id="req-detail-title">
                                            {selectedRequest.subjectCode} — {selectedRequest.subjectName}
                                        </h3>
                                        <span className="text-muted meta-text-xs">
                                            Requested by {selectedRequest.studentName} ({selectedRequest.registerNumber})
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="modal-close"
                                    onClick={() => setSelectedRequest(null)}
                                    disabled={isSaving}
                                    aria-label="Close request details"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            <div className="modal-body subject-request-scroll">
                                {selectedRequest.notes && (
                                    <div className="bug-detail-description">
                                        {selectedRequest.notes}
                                    </div>
                                )}

                                <div>
                                    <strong className="meta-text-xs text-muted" style={{ display: "block", marginBottom: "0.45rem" }}>
                                        PROPOSED EXPERIMENTS ({selectedRequest.experiments?.length || 0})
                                    </strong>
                                    {selectedRequest.experiments?.length > 0 ? (
                                        <ul className="request-exp-summary">
                                            {selectedRequest.experiments.map((exp, idx) => (
                                                <li key={idx}>
                                                    <span className="badge-code tabular-nums">
                                                        #{String(exp.experimentNumber).padStart(2, "0")}
                                                    </span>
                                                    <span style={{ flex: 1 }}>{exp.experimentTitle}</span>
                                                    {exp.githubUrl ? (
                                                        <a
                                                            href={exp.githubUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="table-link"
                                                        >
                                                            <ExternalLink size={12} />
                                                            <span>GitHub</span>
                                                        </a>
                                                    ) : (
                                                        <span className="text-muted meta-text-xs">No link</span>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="text-muted meta-text-xs">
                                            No experiment titles provided (subject request only).
                                        </p>
                                    )}
                                </div>

                                <label className="checkbox-container" htmlFor="add-to-catalog-checkbox">
                                    <input
                                        id="add-to-catalog-checkbox"
                                        type="checkbox"
                                        className="custom-checkbox"
                                        checked={addToCatalog}
                                        onChange={(e) => setAddToCatalog(e.target.checked)}
                                    />
                                    <span className="checkbox-label-text" style={{ fontSize: "var(--text-sm)" }}>
                                        Automatically add subject and linked experiments (with valid GitHub URLs) to the course catalog when approving.
                                    </span>
                                </label>

                                <div className="form-group">
                                    <label htmlFor="req-admin-note">Admin Note (visible to student)</label>
                                    <textarea
                                        id="req-admin-note"
                                        className="form-control report-bug-textarea"
                                        rows={2}
                                        maxLength={1000}
                                        value={adminNote}
                                        onChange={(e) => setAdminNote(e.target.value)}
                                        placeholder="Optional note or feedback for the student..."
                                    />
                                </div>
                            </div>

                            <div className="modal-footer modal-footer-split">
                                <button
                                    type="button"
                                    className="btn btn-danger-outline btn-sm"
                                    disabled={isSaving}
                                    onClick={() => handleAction("rejected")}
                                >
                                    <XCircle size={14} />
                                    <span>Reject</span>
                                </button>
                                <div className="modal-footer-group">
                                    <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        disabled={isSaving}
                                        onClick={() => setSelectedRequest(null)}
                                    >
                                        Close
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        disabled={isSaving}
                                        onClick={() => handleAction("approved")}
                                    >
                                        <CheckCircle2 size={14} />
                                        <span>{isSaving ? "Saving..." : "Approve"}</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </section>
    );
}
