import React, { useState } from "react";
import ExperimentForm from "./ExperimentForm";
import { ExperimentSkeleton } from "./LoadingSkeleton";
import EmptyState from "./EmptyState";
import {
    Plus,
    FlaskConical,
    BookOpen,
    Search,
    X,
    Edit2,
    Trash2,
    ExternalLink,
    GitFork
} from "lucide-react";

export default function ExperimentList({
    subjects = [],
    selectedSubject,
    onSelectSubject,
    experiments,
    isLoading,
    onAddExperiment,
    onUpdateExperiment,
    onDeleteExperiment,
    editingExperiment,
    setEditingExperiment
}) {
    const [showForm, setShowForm] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [repoFilter, setRepoFilter] = useState("all"); // "all" | "linked" | "unlinked"
    const [addingKeywordForId, setAddingKeywordForId] = useState(null);
    const [inlineKeywordValue, setInlineKeywordValue] = useState("");
    const [savingKeywordId, setSavingKeywordId] = useState(null);

    if (!selectedSubject) {
        return (
            <section className="panel experiments-section">
                <EmptyState
                    icon={BookOpen}
                    title="No subject selected"
                    description="Choose a subject from the catalog to view or configure its laboratory experiments."
                />
            </section>
        );
    }

    const isFormOpen = showForm || Boolean(editingExperiment);

    const handleFormSubmit = async (formData) => {
        if (editingExperiment) {
            await onUpdateExperiment(editingExperiment._id, formData);
            setEditingExperiment(null);
            setShowForm(false);
        } else {
            await onAddExperiment(formData);
            setShowForm(false);
        }
    };

    const handleCancelForm = () => {
        setShowForm(false);
        setEditingExperiment(null);
    };

    const handleStartAdd = () => {
        setEditingExperiment(null);
        setShowForm(true);
    };

    const handleInlineAddKeyword = async (exp) => {
        const incoming = inlineKeywordValue
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
        if (incoming.length === 0) {
            setAddingKeywordForId(null);
            setInlineKeywordValue("");
            return;
        }
        const merged = Array.from(new Set([...(exp.keywords || []), ...incoming])).slice(0, 25);
        try {
            setSavingKeywordId(exp._id);
            await onUpdateExperiment(exp._id, {
                experimentNumber: exp.experimentNumber,
                experimentTitle: exp.experimentTitle,
                githubUrl: exp.githubUrl,
                keywords: merged
            });
            setAddingKeywordForId(null);
            setInlineKeywordValue("");
        } finally {
            setSavingKeywordId(null);
        }
    };

    const handleInlineDeleteKeyword = async (exp, keywordToRemove) => {
        const remaining = (exp.keywords || []).filter((kw) => kw !== keywordToRemove);
        try {
            setSavingKeywordId(exp._id);
            await onUpdateExperiment(exp._id, {
                experimentNumber: exp.experimentNumber,
                experimentTitle: exp.experimentTitle,
                githubUrl: exp.githubUrl,
                keywords: remaining
            });
        } finally {
            setSavingKeywordId(null);
        }
    };

    const filteredExperiments = (experiments || []).filter((exp) => {
        const hasUrl = Boolean(exp.githubUrl && exp.githubUrl.trim());
        if (repoFilter === "linked" && !hasUrl) return false;
        if (repoFilter === "unlinked" && hasUrl) return false;

        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
            (exp.experimentTitle || "").toLowerCase().includes(q) ||
            (exp.repositoryName || "").toLowerCase().includes(q) ||
            (exp.githubUrl || "").toLowerCase().includes(q) ||
            (exp.keywords || []).some((kw) => kw.toLowerCase().includes(q)) ||
            String(exp.experimentNumber || "").includes(q)
        );
    });

    return (
        <section className="panel experiments-section" aria-label="Laboratory experiments">
            <div className="panel-header">
                <div className="panel-header-info">
                    <h3>
                        <FlaskConical size={17} className="text-primary" />
                        <span>{selectedSubject.subjectName}</span>
                        <span className="badge-code">{selectedSubject.subjectCode}</span>
                    </h3>
                    <p className="tabular-nums">
                        {experiments.length} {experiments.length === 1 ? "experiment" : "experiments"} configured for this course.
                    </p>
                </div>

                {!isFormOpen && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleStartAdd}>
                        <Plus size={15} />
                        <span>Add Experiment</span>
                    </button>
                )}
            </div>

            <div className="toolbar-row">
                <div className="admin-subject-selector-bar inline-flex-grow">
                    {subjects.length > 0 && onSelectSubject && (
                        <select
                            className="admin-subject-select"
                            value={selectedSubject._id}
                            aria-label="Filter by subject"
                            onChange={(e) => {
                                const found = subjects.find((s) => s._id === e.target.value);
                                if (found) onSelectSubject(found);
                            }}
                        >
                            {subjects.map((s) => (
                                <option key={s._id} value={s._id}>
                                    {s.subjectCode} — {s.subjectName}
                                </option>
                            ))}
                        </select>
                    )}

                    <div className="search-input-wrap">
                        <Search size={14} className="search-icon" aria-hidden="true" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search experiments or repos..."
                            aria-label="Search experiments"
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
                </div>

                <div className="filter-pills" role="group" aria-label="Filter by repository link">
                    <button
                        type="button"
                        className={`filter-pill ${repoFilter === "all" ? "active" : ""}`}
                        onClick={() => setRepoFilter("all")}
                    >
                        All
                    </button>
                    <button
                        type="button"
                        className={`filter-pill ${repoFilter === "linked" ? "active" : ""}`}
                        onClick={() => setRepoFilter("linked")}
                    >
                        With URL
                    </button>
                    <button
                        type="button"
                        className={`filter-pill ${repoFilter === "unlinked" ? "active" : ""}`}
                        onClick={() => setRepoFilter("unlinked")}
                    >
                        Missing URL
                    </button>
                </div>
            </div>

            {isFormOpen && (
                <ExperimentForm
                    editingExperiment={editingExperiment}
                    onSubmit={handleFormSubmit}
                    onCancel={handleCancelForm}
                    isLoading={isLoading}
                />
            )}

            <div className="panel-body-flush">
                {isLoading && !experiments.length ? (
                    <div>
                        <ExperimentSkeleton />
                        <ExperimentSkeleton />
                        <ExperimentSkeleton />
                    </div>
                ) : experiments.length === 0 ? (
                    <EmptyState
                        icon={FlaskConical}
                        title="No experiments yet"
                        description="Add the first experiment for this subject so students can match their GitHub repositories."
                        actionLabel="Add Experiment"
                        onAction={handleStartAdd}
                    />
                ) : filteredExperiments.length === 0 ? (
                    <EmptyState
                        icon={Search}
                        title="No matching experiments"
                        description="No experiments match your current search or filter."
                    />
                ) : (
                    <div className="table-responsive">
                        <table className="data-table data-table-responsive">
                            <thead>
                                <tr>
                                    <th className="col-w-num">No.</th>
                                    <th>Experiment Title</th>
                                    <th className="col-w-repo">Repository</th>
                                    <th className="col-w-repo">Match Keywords</th>
                                    <th className="col-right col-w-actions-md">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredExperiments.map((exp) => {
                                    const num = String(exp.experimentNumber).padStart(2, "0");
                                    const expKeywords = Array.isArray(exp.keywords) ? exp.keywords : [];
                                    const isSavingKw = savingKeywordId === exp._id;
                                    return (
                                        <tr key={exp._id}>
                                            <td data-label="No.">
                                                <span className="badge-code tabular-nums">#{num}</span>
                                            </td>
                                            <td data-label="Title">
                                                <div className="table-cell-title">
                                                    {exp.experimentTitle}
                                                </div>
                                            </td>
                                            <td data-label="Repository">
                                                {exp.githubUrl ? (
                                                    <div>
                                                        <a
                                                            href={exp.githubUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="table-link"
                                                            title={exp.githubUrl}
                                                        >
                                                            <GitFork size={13} />
                                                            <span>
                                                                {exp.repositoryName || exp.githubUrl}
                                                            </span>
                                                            <ExternalLink size={12} />
                                                        </a>
                                                    </div>
                                                ) : (
                                                    <span className="text-muted">—</span>
                                                )}
                                            </td>
                                            <td data-label="Keywords">
                                                <div className="table-keywords-cell">
                                                    {expKeywords.map((kw) => (
                                                        <span key={kw} className="keyword-chip keyword-chip-sm">
                                                            <span>{kw}</span>
                                                            <button
                                                                type="button"
                                                                className="keyword-chip-remove"
                                                                disabled={isSavingKw}
                                                                onClick={() => handleInlineDeleteKeyword(exp, kw)}
                                                                aria-label={`Delete keyword ${kw}`}
                                                                title={`Delete ${kw}`}
                                                            >
                                                                <X size={10} />
                                                            </button>
                                                        </span>
                                                    ))}

                                                    {addingKeywordForId === exp._id ? (
                                                        <div className="inline-kw-editor">
                                                            <input
                                                                type="text"
                                                                className="table-input inline-kw-input"
                                                                value={inlineKeywordValue}
                                                                onChange={(e) => setInlineKeywordValue(e.target.value)}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === "Enter") {
                                                                        e.preventDefault();
                                                                        handleInlineAddKeyword(exp);
                                                                    } else if (e.key === "Escape") {
                                                                        setAddingKeywordForId(null);
                                                                        setInlineKeywordValue("");
                                                                    }
                                                                }}
                                                                placeholder="kw1, kw2..."
                                                                aria-label={`Add keywords for ${exp.experimentTitle}`}
                                                                autoFocus
                                                            />
                                                            <button
                                                                type="button"
                                                                className="btn btn-primary btn-xs"
                                                                disabled={isSavingKw}
                                                                onClick={() => handleInlineAddKeyword(exp)}
                                                            >
                                                                Add
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn btn-ghost btn-xs"
                                                                onClick={() => {
                                                                    setAddingKeywordForId(null);
                                                                    setInlineKeywordValue("");
                                                                }}
                                                                aria-label="Cancel adding keyword"
                                                            >
                                                                <X size={12} />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="btn btn-ghost btn-xs btn-add-kw"
                                                            disabled={isSavingKw}
                                                            onClick={() => {
                                                                setAddingKeywordForId(exp._id);
                                                                setInlineKeywordValue("");
                                                            }}
                                                            title="Add match keyword"
                                                        >
                                                            <Plus size={11} />
                                                            <span>Keyword</span>
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                            <td data-label="Actions" className="col-right">
                                                <div className="table-actions">
                                                    <button
                                                        type="button"
                                                        className="btn-icon primary"
                                                        onClick={() => {
                                                            setEditingExperiment(exp);
                                                            setShowForm(true);
                                                        }}
                                                        title="Edit experiment"
                                                        aria-label={`Edit ${exp.experimentTitle}`}
                                                    >
                                                        <Edit2 size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn-icon danger"
                                                        onClick={() => onDeleteExperiment(exp)}
                                                        title="Delete experiment"
                                                        aria-label={`Delete ${exp.experimentTitle}`}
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

            {!isLoading && experiments.length > 0 && (
                <div className="table-footer tabular-nums">
                    <span>
                        Showing {filteredExperiments.length} of {experiments.length} experiments
                    </span>
                    <span>{selectedSubject.subjectCode}</span>
                </div>
            )}
        </section>
    );
}
