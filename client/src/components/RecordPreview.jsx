import React, { useState } from "react";
import {
    FileText,
    CheckCircle2,
    AlertCircle,
    Download,
    ExternalLink,
    Plus,
    Trash2,
    ShieldCheck,
    Calendar,
    Award,
    Edit3,
    BookOpen,
    User,
    GitBranch,
    RefreshCw
} from "lucide-react";

export default function RecordPreview({
    record,
    setRecord,
    onDownloadPdf,
    isDownloadingPdf,
    onReset
}) {
    const [activeTab, setActiveTab] = useState("experiments"); // "experiments" | "student" | "subject"

    if (!record) return null;

    // Helper handlers for updating top-level student & subject
    const handleStudentChange = (field, value) => {
        setRecord((prev) => ({
            ...prev,
            student: {
                ...prev.student,
                [field]: value
            }
        }));
    };

    const handleSubjectChange = (field, value) => {
        setRecord((prev) => ({
            ...prev,
            subject: {
                ...prev.subject,
                [field]: value
            }
        }));
    };

    // Helper handler for experiment rows
    const handleExperimentChange = (index, field, value) => {
        setRecord((prev) => {
            const updatedExperiments = [...prev.experiments];
            updatedExperiments[index] = {
                ...updatedExperiments[index],
                [field]: field === "experimentNumber" ? Number(value) || "" : value
            };
            return {
                ...prev,
                experiments: updatedExperiments
            };
        });
    };

    const handleAddExperiment = () => {
        setRecord((prev) => {
            const nextNum = prev.experiments.length > 0
                ? Math.max(...prev.experiments.map((e) => Number(e.experimentNumber) || 0)) + 1
                : 1;

            const newExp = {
                experimentNumber: nextNum,
                experimentTitle: "New Experiment",
                githubUrl: "",
                repositoryName: "",
                date: new Date().toLocaleDateString("en-GB"),
                mark: "",
                matched: false
            };

            return {
                ...prev,
                experiments: [...prev.experiments, newExp]
            };
        });
    };

    const handleDeleteExperiment = (index) => {
        setRecord((prev) => ({
            ...prev,
            experiments: prev.experiments.filter((_, i) => i !== index)
        }));
    };

    // Declaration handlers
    const isConfirmed = Boolean(record.declaration?.confirmed);

    const handleToggleConfirmation = () => {
        setRecord((prev) => ({
            ...prev,
            declaration: {
                ...prev.declaration,
                confirmed: !prev.declaration?.confirmed,
                date: prev.declaration?.date || new Date().toLocaleDateString("en-GB")
            }
        }));
    };

    const handleDeclarationDateChange = (val) => {
        setRecord((prev) => ({
            ...prev,
            declaration: {
                ...prev.declaration,
                date: val
            }
        }));
    };

    const matchedCount = (record.experiments || []).filter((e) => e.matched).length;
    const totalCount = (record.experiments || []).length;

    return (
        <div className="record-preview-container">
            {/* Header / Summary Card */}
            <div className="preview-header-card">
                <div className="preview-header-left">
                    <div className="preview-badge">
                        <Edit3 size={14} />
                        <span>Editable Record Preview</span>
                    </div>
                    <h2>Laboratory Record Sheet</h2>
                    <p className="preview-subtitle">
                        Review and customize your record details below before finalizing.
                        All fields are fully editable.
                    </p>
                </div>

                <div className="preview-header-right">
                    <div className="match-pill-card">
                        <span className="match-pill-title">Verified Repositories</span>
                        <span className="match-pill-value">
                            {matchedCount} / {totalCount} Matched
                        </span>
                    </div>

                    {onReset && (
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={onReset}
                            title="Generate another record"
                        >
                            <RefreshCw size={14} />
                            <span>Start Over</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Editable Student & Subject Information Section */}
            <div className="preview-section-card">
                <div className="section-title-row">
                    <div className="title-with-icon">
                        <User size={18} className="text-primary" />
                        <h3>Student & Subject Details</h3>
                    </div>
                    <span className="section-hint">Click any field to edit directly</span>
                </div>

                <div className="details-form-grid">
                    <div className="form-group">
                        <label htmlFor="editStudentName">Student Name</label>
                        <input
                            id="editStudentName"
                            type="text"
                            className="form-control"
                            value={record.student?.studentName || ""}
                            onChange={(e) => handleStudentChange("studentName", e.target.value)}
                            placeholder="Student Name"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="editRegNum">Register Number</label>
                        <input
                            id="editRegNum"
                            type="text"
                            className="form-control"
                            value={record.student?.registerNumber || ""}
                            onChange={(e) => handleStudentChange("registerNumber", e.target.value)}
                            placeholder="Register Number"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="editGhUser">GitHub Username</label>
                        <input
                            id="editGhUser"
                            type="text"
                            className="form-control"
                            value={record.student?.githubUsername || ""}
                            onChange={(e) => handleStudentChange("githubUsername", e.target.value)}
                            placeholder="GitHub Username"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="editSubjectCode">Subject Code</label>
                        <input
                            id="editSubjectCode"
                            type="text"
                            className="form-control"
                            value={record.subject?.subjectCode || ""}
                            onChange={(e) => handleSubjectChange("subjectCode", e.target.value)}
                            placeholder="Subject Code"
                            required
                        />
                    </div>

                    <div className="form-group span-2">
                        <label htmlFor="editSubjectName">Subject Name</label>
                        <input
                            id="editSubjectName"
                            type="text"
                            className="form-control"
                            value={record.subject?.subjectName || ""}
                            onChange={(e) => handleSubjectChange("subjectName", e.target.value)}
                            placeholder="Subject Name"
                            required
                        />
                    </div>
                </div>
            </div>

            {/* Editable Experiments Table Section */}
            <div className="preview-section-card">
                <div className="section-title-row">
                    <div className="title-with-icon">
                        <BookOpen size={18} className="text-primary" />
                        <h3>Experiments List ({totalCount})</h3>
                    </div>
                    <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={handleAddExperiment}
                    >
                        <Plus size={14} />
                        <span>Add Experiment</span>
                    </button>
                </div>

                {record.experiments && record.experiments.length > 0 ? (
                    <div className="table-responsive">
                        <table className="record-table">
                            <thead>
                                <tr>
                                    <th style={{ width: "70px" }}>Exp #</th>
                                    <th style={{ width: "130px" }}>Date</th>
                                    <th>Experiment Title</th>
                                    <th>GitHub Repository URL</th>
                                    <th style={{ width: "90px" }}>Mark</th>
                                    <th style={{ width: "120px" }}>Status</th>
                                    <th style={{ width: "60px" }}>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {record.experiments.map((exp, idx) => (
                                    <tr key={idx} className={exp.matched ? "row-matched" : "row-unmatched"}>
                                        <td>
                                            <input
                                                type="number"
                                                min="1"
                                                className="table-input exp-num-input"
                                                value={exp.experimentNumber ?? ""}
                                                onChange={(e) =>
                                                    handleExperimentChange(idx, "experimentNumber", e.target.value)
                                                }
                                                aria-label={`Experiment number for row ${idx + 1}`}
                                            />
                                        </td>
                                        <td>
                                            <input
                                                type="text"
                                                className="table-input"
                                                placeholder="DD/MM/YYYY"
                                                value={exp.date || ""}
                                                onChange={(e) =>
                                                    handleExperimentChange(idx, "date", e.target.value)
                                                }
                                                aria-label={`Date for experiment ${idx + 1}`}
                                            />
                                        </td>
                                        <td>
                                            <input
                                                type="text"
                                                className="table-input"
                                                placeholder="Experiment Title"
                                                value={exp.experimentTitle || ""}
                                                onChange={(e) =>
                                                    handleExperimentChange(idx, "experimentTitle", e.target.value)
                                                }
                                                aria-label={`Title for experiment ${idx + 1}`}
                                            />
                                        </td>
                                        <td>
                                            <div className="url-input-wrapper">
                                                <input
                                                    type="url"
                                                    className="table-input"
                                                    placeholder="https://github.com/..."
                                                    value={exp.githubUrl || ""}
                                                    onChange={(e) =>
                                                        handleExperimentChange(idx, "githubUrl", e.target.value)
                                                    }
                                                    aria-label={`GitHub URL for experiment ${idx + 1}`}
                                                />
                                                {exp.githubUrl && (
                                                    <a
                                                        href={exp.githubUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="table-url-link"
                                                        title="Open URL"
                                                    >
                                                        <ExternalLink size={13} />
                                                    </a>
                                                )}
                                            </div>
                                        </td>
                                        <td>
                                            <input
                                                type="text"
                                                className="table-input mark-input"
                                                placeholder="—"
                                                value={exp.mark || ""}
                                                onChange={(e) =>
                                                    handleExperimentChange(idx, "mark", e.target.value)
                                                }
                                                aria-label={`Mark for experiment ${idx + 1}`}
                                            />
                                        </td>
                                        <td>
                                            {exp.matched ? (
                                                <span className="badge-match-success" title={exp.repositoryName}>
                                                    <CheckCircle2 size={12} />
                                                    <span>Matched</span>
                                                </span>
                                            ) : (
                                                <span className="badge-match-warning" title="Repository not found on GitHub">
                                                    <AlertCircle size={12} />
                                                    <span>Unmatched</span>
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <button
                                                type="button"
                                                className="btn-row-delete"
                                                onClick={() => handleDeleteExperiment(idx)}
                                                title="Remove this experiment"
                                                aria-label={`Remove experiment ${idx + 1}`}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="table-empty-box">
                        <p>No experiments added yet.</p>
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={handleAddExperiment}
                        >
                            <Plus size={14} />
                            <span>Add First Experiment</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Declaration & Approval Section */}
            <div className={`declaration-card ${isConfirmed ? "declaration-approved" : "declaration-pending"}`}>
                <div className="declaration-header">
                    <div className="declaration-icon-badge">
                        <ShieldCheck size={20} />
                    </div>
                    <div>
                        <h4>Academic Declaration & Approval</h4>
                        <p>
                            College regulations require student verification prior to PDF generation.
                        </p>
                    </div>
                </div>

                <div className="declaration-body">
                    <label className="checkbox-container">
                        <input
                            type="checkbox"
                            checked={isConfirmed}
                            onChange={handleToggleConfirmation}
                            className="custom-checkbox"
                            id="approvalCheckbox"
                        />
                        <span className="checkbox-label-text">
                            <strong>I confirm</strong> that the experiments and GitHub links provided are
                            entirely my own work.
                        </span>
                    </label>

                    <div className="declaration-meta-row">
                        <div className="declaration-date-group">
                            <label htmlFor="declDate">Declaration Date:</label>
                            <input
                                id="declDate"
                                type="text"
                                className="form-control form-control-sm"
                                style={{ width: "140px" }}
                                value={record.declaration?.date || ""}
                                onChange={(e) => handleDeclarationDateChange(e.target.value)}
                                placeholder="DD/MM/YYYY"
                            />
                        </div>

                        <div className="approval-status-tag">
                            {isConfirmed ? (
                                <span className="status-approved">
                                    <CheckCircle2 size={15} /> Approved & Ready for Export
                                </span>
                            ) : (
                                <span className="status-pending">
                                    <AlertCircle size={15} /> Approval Required Before Download
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* PDF Action Bar */}
                <div className="declaration-actions">
                    <button
                        type="button"
                        className={`btn btn-lg ${isConfirmed ? "btn-success" : "btn-disabled"}`}
                        disabled={!isConfirmed || isDownloadingPdf}
                        onClick={() => onDownloadPdf(record)}
                        title={isConfirmed ? "Generate and download official PDF" : "Please approve the declaration first"}
                    >
                        {isDownloadingPdf ? (
                            <>
                                <RefreshCw className="animate-spin" size={18} />
                                <span>Generating PDF...</span>
                            </>
                        ) : (
                            <>
                                <Download size={18} />
                                <span>Download PDF</span>
                            </>
                        )}
                    </button>

                    {!isConfirmed && (
                        <p className="approval-warning-text">
                            * Please review your experiment details and check the confirmation box above to download the PDF.
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}
