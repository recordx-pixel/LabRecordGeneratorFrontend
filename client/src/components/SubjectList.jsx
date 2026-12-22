import React, { useState } from "react";
import { SubjectSkeleton } from "./LoadingSkeleton";
import EmptyState from "./EmptyState";
import { Plus, BookOpen, Search, X, Edit2, Trash2, ArrowRight } from "lucide-react";

export default function SubjectList({
    subjects,
    selectedSubject,
    onSelectSubject,
    onOpenAddSubject,
    onEditSubject,
    onDeleteSubject,
    onManageExperiments,
    isLoading
}) {
    const [searchQuery, setSearchQuery] = useState("");

    const filteredSubjects = (subjects || []).filter((subject) => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
            (subject.subjectCode || "").toLowerCase().includes(q) ||
            (subject.subjectName || "").toLowerCase().includes(q)
        );
    });

    return (
        <section className="panel subjects-section" aria-label="Subjects catalog">
            <div className="panel-header">
                <div className="panel-header-info">
                    <h3>
                        <BookOpen size={17} className="text-primary" />
                        <span>Subjects</span>
                    </h3>
                    <p>Create, edit, and organize courses available in the student portal.</p>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAddSubject}>
                    <Plus size={15} />
                    <span>Add Subject</span>
                </button>
            </div>

            <div className="toolbar-row">
                <div className="search-input-wrap">
                    <Search size={14} className="search-icon" aria-hidden="true" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by subject code or name..."
                        aria-label="Search subjects"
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
                <span className="text-muted tabular-nums meta-text-xs">
                    {filteredSubjects.length} of {subjects.length} subjects
                </span>
            </div>

            <div className="panel-body-flush">
                {isLoading ? (
                    <div>
                        <SubjectSkeleton />
                        <SubjectSkeleton />
                        <SubjectSkeleton />
                    </div>
                ) : subjects.length === 0 ? (
                    <EmptyState
                        icon={BookOpen}
                        title="No subjects configured"
                        description="Create your first subject to start adding laboratory experiments."
                        actionLabel="Add Subject"
                        onAction={onOpenAddSubject}
                    />
                ) : filteredSubjects.length === 0 ? (
                    <EmptyState
                        icon={Search}
                        title="No matching subjects"
                        description={`No subjects match "${searchQuery}". Try a different code or keyword.`}
                    />
                ) : (
                    <div className="table-responsive">
                        <table className="data-table data-table-responsive">
                            <thead>
                                <tr>
                                    <th className="col-w-code">Code</th>
                                    <th>Subject Name</th>
                                    <th className="col-w-status">Status</th>
                                    <th className="col-right col-w-actions-lg">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredSubjects.map((subject) => {
                                    const isSelected = selectedSubject?._id === subject._id;
                                    return (
                                        <tr
                                            key={subject._id}
                                            className={`table-row-clickable ${isSelected ? "row-selected" : ""}`}
                                            onClick={() => onSelectSubject(subject)}
                                        >
                                            <td data-label="Code">
                                                <span className="badge-code">{subject.subjectCode}</span>
                                            </td>
                                            <td data-label="Subject">
                                                <div className="table-cell-title">{subject.subjectName}</div>
                                            </td>
                                            <td data-label="Status">
                                                {isSelected ? (
                                                    <span className="badge badge-primary">Active</span>
                                                ) : (
                                                    <span className="badge badge-neutral">Catalog</span>
                                                )}
                                            </td>
                                            <td
                                                data-label="Actions"
                                                className="col-right"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <div className="table-actions">
                                                    <button
                                                        type="button"
                                                        className="btn btn-secondary btn-xs"
                                                        onClick={() => {
                                                            onSelectSubject(subject);
                                                            if (onManageExperiments) {
                                                                onManageExperiments(subject);
                                                            }
                                                        }}
                                                    >
                                                        <span>Experiments</span>
                                                        <ArrowRight size={12} />
                                                    </button>
                                                    {onEditSubject && (
                                                        <button
                                                            type="button"
                                                            className="btn-icon primary"
                                                            onClick={() => onEditSubject(subject)}
                                                            title={`Edit ${subject.subjectCode}`}
                                                            aria-label={`Edit ${subject.subjectName}`}
                                                        >
                                                            <Edit2 size={14} />
                                                        </button>
                                                    )}
                                                    {onDeleteSubject && (
                                                        <button
                                                            type="button"
                                                            className="btn-icon danger"
                                                            onClick={() => onDeleteSubject(subject)}
                                                            title={`Delete ${subject.subjectCode}`}
                                                            aria-label={`Delete ${subject.subjectName}`}
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    )}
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
        </section>
    );
}
