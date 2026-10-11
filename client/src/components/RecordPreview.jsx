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
    RefreshCw,
    Monitor,
    LayoutList,
    FileCheck,
    Eye
} from "lucide-react";
import DatePicker from "./DatePicker";
import PdfPreviewModal from "./PdfPreviewModal";
import * as api from "../services/api";

export default function RecordPreview({
    record,
    setRecord,
    onDownloadPdf,
    isDownloadingPdf,
    onReset
}) {
    // View mode: "editor" (interactive table) or "sheet" (academic formatted document)
    const [viewMode, setViewMode] = useState("editor");

    // Browser PDF Preview Modal State
    const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
    const [previewPdfBlobUrl, setPreviewPdfBlobUrl] = useState(null);
    const [isGeneratingBrowserPreview, setIsGeneratingBrowserPreview] = useState(false);
    const [previewError, setPreviewError] = useState("");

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

    // Generate in-memory PDF and open Browser Preview Modal
    const handleOpenBrowserPreview = async () => {
        try {
            setIsGeneratingBrowserPreview(true);
            setPreviewError("");

            // Always ensure confirmed: true in temporary payload so backend generates preview
            const previewPayload = {
                ...record,
                declaration: {
                    ...record.declaration,
                    confirmed: true,
                    date: record.declaration?.date || new Date().toLocaleDateString("en-GB")
                }
            };

            const blob = await api.generateRecordPdf(previewPayload);
            const url = window.URL.createObjectURL(blob);
            setPreviewPdfBlobUrl(url);
            setIsPreviewModalOpen(true);
        } catch (err) {
            console.error("Browser preview error:", err);
            setPreviewError(err.message || "Failed to generate preview in browser window.");
        } finally {
            setIsGeneratingBrowserPreview(false);
        }
    };

    // Directly open PDF preview in a new standalone browser tab/window
    const handleOpenNewWindowDirectly = async () => {
        try {
            setIsGeneratingBrowserPreview(true);
            setPreviewError("");

            const previewPayload = {
                ...record,
                declaration: {
                    ...record.declaration,
                    confirmed: true,
                    date: record.declaration?.date || new Date().toLocaleDateString("en-GB")
                }
            };

            const blob = await api.generateRecordPdf(previewPayload);
            const url = window.URL.createObjectURL(blob);
            setPreviewPdfBlobUrl(url);
            window.open(url, "_blank", "noopener,noreferrer");
        } catch (err) {
            console.error("New window preview error:", err);
            setPreviewError(err.message || "Failed to open preview in new browser window.");
        } finally {
            setIsGeneratingBrowserPreview(false);
        }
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
                        <span>Interactive Record Preview</span>
                    </div>
                    <h2>Laboratory Record Sheet</h2>
                    <p className="preview-subtitle">
                        Review, edit, and preview your official academic record in your browser before downloading.
                    </p>
                </div>

                <div className="preview-header-right">
                    {/* View Mode Toggle: Table Editor vs Academic Sheet */}
                    <div className="view-mode-toggle-group" role="tablist" aria-label="Preview View Modes">
                        <button
                            type="button"
                            className={`btn-mode-toggle ${viewMode === "editor" ? "active" : ""}`}
                            onClick={() => setViewMode("editor")}
                            title="Interactive Table Editor"
                        >
                            <LayoutList size={14} />
                            <span>Experiment Widgets</span>
                        </button>
                        <button
                            type="button"
                            className={`btn-mode-toggle ${viewMode === "sheet" ? "active" : ""}`}
                            onClick={() => setViewMode("sheet")}
                            title="Formatted Academic Document Sheet"
                        >
                            <FileCheck size={14} />
                            <span>Academic Sheet</span>
                        </button>
                    </div>

                    {/* Quick Button: Preview in Browser Window */}
                    <button
                        type="button"
                        className="btn btn-outline btn-sm btn-browser-preview"
                        onClick={handleOpenBrowserPreview}
                        disabled={isGeneratingBrowserPreview}
                        title="Open live PDF preview in a dedicated browser window"
                    >
                        {isGeneratingBrowserPreview ? (
                            <RefreshCw className="animate-spin" size={14} />
                        ) : (
                            <Monitor size={14} />
                        )}
                        <span>Preview in Window</span>
                    </button>

                    <div className="match-pill-card">
                        <span className="match-pill-title">Verified Repos</span>
                        <span className="match-pill-value">
                            {matchedCount} / {totalCount} Matched
                        </span>
                    </div>

                    {onReset && (
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={onReset}
                            title="Start over with new details"
                        >
                            <RefreshCw size={14} />
                            <span>Start Over</span>
                        </button>
                    )}
                </div>
            </div>

            {previewError && (
                <div className="form-error-banner">
                    <AlertCircle size={18} />
                    <span>{previewError}</span>
                </div>
            )}

            {/* View Mode 1: Interactive Table Editor */}
            {viewMode === "editor" ? (
                <>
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

                    {/* Stack of Experiment Widgets */}
                    <div className="experiments-stack-section">
                        <div className="section-title-row">
                            <div className="title-with-icon">
                                <BookOpen size={18} className="text-primary" />
                                <h3>Laboratory Experiments ({totalCount})</h3>
                            </div>
                            <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={handleAddExperiment}
                            >
                                <Plus size={15} />
                                <span>Add Experiment</span>
                            </button>
                        </div>

                        {record.experiments && record.experiments.length > 0 ? (
                            <div className="experiment-widgets-stack">
                                {record.experiments.map((exp, idx) => (
                                    <div
                                        key={idx}
                                        className={`experiment-widget-card ${exp.matched ? "matched" : "unmatched"}`}
                                    >
                                        {/* Widget Top Header Bar */}
                                        <div className="widget-header">
                                            <div className="widget-header-left">
                                                <div className="widget-number-badge">
                                                    <span>#{String(exp.experimentNumber || idx + 1).padStart(2, "0")}</span>
                                                </div>
                                                <div className="widget-title-preview">
                                                    <h4 className="widget-heading-text">
                                                        {exp.experimentTitle || `Experiment ${idx + 1}`}
                                                    </h4>
                                                    <span className="widget-sub-repo">
                                                        {exp.repositoryName
                                                            ? `Repository: ${exp.repositoryName}`
                                                            : (exp.githubUrl
                                                                ? `Repository: ${exp.githubUrl.replace(/^https?:\/\/github\.com\//, "")}`
                                                                : "Configure experiment details below")}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="widget-header-right">
                                                {exp.matched ? (
                                                    <span className="badge-match-success" title={exp.repositoryName}>
                                                        <CheckCircle2 size={13} />
                                                        <span>Matched</span>
                                                    </span>
                                                ) : (
                                                    <span className="badge-match-warning" title="Repository not matched on GitHub">
                                                        <AlertCircle size={13} />
                                                        <span>Unmatched</span>
                                                    </span>
                                                )}

                                                {exp.githubUrl && (
                                                    <a
                                                        href={exp.githubUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="btn btn-outline btn-xs btn-open-repo"
                                                        title="Open repository in GitHub"
                                                    >
                                                        <ExternalLink size={13} />
                                                        <span>GitHub</span>
                                                    </a>
                                                )}

                                                <button
                                                    type="button"
                                                    className="btn-widget-delete"
                                                    onClick={() => handleDeleteExperiment(idx)}
                                                    title="Remove this experiment"
                                                    aria-label={`Remove experiment ${idx + 1}`}
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Widget Form Body */}
                                        <div className="widget-body">
                                            <div className="widget-grid">
                                                <div className="form-group span-full">
                                                    <label htmlFor={`exp-title-${idx}`}>
                                                        Experiment Title *
                                                    </label>
                                                    <input
                                                        id={`exp-title-${idx}`}
                                                        type="text"
                                                        className="form-control"
                                                        placeholder="e.g. Study of Basic Commands & System Configuration"
                                                        value={exp.experimentTitle || ""}
                                                        onChange={(e) =>
                                                            handleExperimentChange(idx, "experimentTitle", e.target.value)
                                                        }
                                                        aria-label={`Title for experiment ${idx + 1}`}
                                                    />
                                                </div>

                                                <div className="form-group">
                                                    <label htmlFor={`exp-num-${idx}`}>
                                                        Experiment Number
                                                    </label>
                                                    <input
                                                        id={`exp-num-${idx}`}
                                                        type="number"
                                                        min="1"
                                                        className="form-control exp-num-control"
                                                        value={exp.experimentNumber ?? ""}
                                                        onChange={(e) =>
                                                            handleExperimentChange(idx, "experimentNumber", e.target.value)
                                                        }
                                                        aria-label={`Experiment number for row ${idx + 1}`}
                                                    />
                                                </div>

                                                <div className="form-group">
                                                    <label>
                                                        <Calendar size={13} className="input-icon" /> Date Conducted *
                                                    </label>
                                                    <DatePicker
                                                        value={exp.date || ""}
                                                        onChange={(val) =>
                                                            handleExperimentChange(idx, "date", val)
                                                        }
                                                        ariaLabel={`Date for experiment ${idx + 1}`}
                                                    />
                                                </div>

                                                <div className="form-group">
                                                    <label htmlFor={`exp-mark-${idx}`}>
                                                        <Award size={13} className="input-icon" /> Mark / Grade
                                                    </label>
                                                    <input
                                                        id={`exp-mark-${idx}`}
                                                        type="text"
                                                        className="form-control"
                                                        placeholder="e.g. 10"
                                                        value={exp.mark || ""}
                                                        onChange={(e) =>
                                                            handleExperimentChange(idx, "mark", e.target.value)
                                                        }
                                                        aria-label={`Mark for experiment ${idx + 1}`}
                                                    />
                                                </div>

                                                <div className="form-group span-full">
                                                    <label htmlFor={`exp-url-${idx}`}>
                                                        <GitBranch size={13} className="input-icon" /> GitHub Repository URL
                                                    </label>
                                                    <div className="input-with-button">
                                                        <input
                                                            id={`exp-url-${idx}`}
                                                            type="url"
                                                            className="form-control"
                                                            placeholder="https://github.com/username/repository-name"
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
                                                                className="btn btn-secondary btn-sm"
                                                                title="Visit GitHub repository in new tab"
                                                            >
                                                                <ExternalLink size={14} />
                                                                <span>Visit</span>
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}

                                {/* Add Another Experiment Footer Button */}
                                <button
                                    type="button"
                                    className="btn btn-outline btn-block btn-add-experiment-widget"
                                    onClick={handleAddExperiment}
                                >
                                    <Plus size={16} />
                                    <span>Add Another Experiment Widget</span>
                                </button>
                            </div>
                        ) : (
                            <div className="table-empty-box">
                                <p>No experiments added yet.</p>
                                <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={handleAddExperiment}
                                >
                                    <Plus size={15} />
                                    <span>Add First Experiment</span>
                                </button>
                            </div>
                        )}
                    </div>
                </>
            ) : (
                /* View Mode 2: Formatted Academic Record Sheet */
                <div className="document-sheet-container">
                    <div className="sheet-watermark-note">
                        <FileCheck size={16} />
                        <span>
                            Previewing on-screen formatted record sheet. Click <strong>"Preview in Browser Window"</strong> to inspect the compiled official PDF.
                        </span>
                    </div>

                    <div className="academic-sheet">
                        <div className="sheet-header">
                            <h2 className="sheet-college-name">SRI ESHWAR COLLEGE OF ENGINEERING</h2>
                            <p className="sheet-college-sub">(An Autonomous Institution, Affiliated to Anna University, Chennai)</p>
                            <p className="sheet-dept-name">DEPARTMENT OF COMPUTER SCIENCE AND ENGINEERING</p>
                            <div className="sheet-cert-tag">LABORATORY RECORD NOTEBOOK</div>
                            <h3 className="sheet-subject-title">
                                {record.subject?.subjectCode} — {record.subject?.subjectName}
                            </h3>
                        </div>

                        <div className="sheet-student-card">
                            <div className="sheet-student-row">
                                <span className="sheet-label">Student Name:</span>
                                <span className="sheet-val">{record.student?.studentName || "—"}</span>
                            </div>
                            <div className="sheet-student-row">
                                <span className="sheet-label">Register Number:</span>
                                <span className="sheet-val sheet-reg">{record.student?.registerNumber || "—"}</span>
                            </div>
                            <div className="sheet-student-row">
                                <span className="sheet-label">GitHub Account:</span>
                                <span className="sheet-val">@{record.student?.githubUsername || "—"}</span>
                            </div>
                            <div className="sheet-student-row">
                                <span className="sheet-label">Date of Record:</span>
                                <span className="sheet-val">{record.declaration?.date || new Date().toLocaleDateString("en-GB")}</span>
                            </div>
                        </div>

                        <div className="sheet-index-section">
                            <h4 className="sheet-index-title">INDEX OF LABORATORY EXPERIMENTS</h4>
                            <table className="sheet-table">
                                <thead>
                                    <tr>
                                        <th style={{ width: "50px" }}>Ex. No</th>
                                        <th style={{ width: "100px" }}>Date</th>
                                        <th>Name of the Experiment</th>
                                        <th>GitHub Repository</th>
                                        <th style={{ width: "70px" }}>Mark</th>
                                        <th style={{ width: "90px" }}>Signature</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(record.experiments || []).map((exp, idx) => (
                                        <tr key={idx}>
                                            <td style={{ textAlign: "center", fontWeight: "700" }}>
                                                {exp.experimentNumber || idx + 1}
                                            </td>
                                            <td style={{ fontSize: "0.82rem" }}>
                                                {exp.date || "—"}
                                            </td>
                                            <td style={{ fontWeight: "600" }}>
                                                {exp.experimentTitle}
                                            </td>
                                            <td style={{ fontSize: "0.78rem", wordBreak: "break-all" }}>
                                                {exp.githubUrl || exp.repositoryName || "—"}
                                            </td>
                                            <td style={{ textAlign: "center", fontWeight: "700" }}>
                                                {exp.mark || "—"}
                                            </td>
                                            <td style={{ textAlign: "center" }}>
                                                <span className="sheet-sig-line"></span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="sheet-declaration-section">
                            <h4 className="sheet-decl-title">STUDENT DECLARATION</h4>
                            <p className="sheet-decl-text">
                                I hereby declare that the laboratory exercises and GitHub repositories documented in this record are authentic, tested, and completed by me for the course {record.subject?.subjectCode} — {record.subject?.subjectName} during the academic period.
                            </p>
                            <div className="sheet-signature-grid">
                                <div className="sheet-signature-box">
                                    <div className="sheet-sig-mark">
                                        {isConfirmed ? (
                                            <span className="digitally-approved-tag">
                                                ✓ Digitally Confirmed: {record.student?.studentName}
                                            </span>
                                        ) : (
                                            <span className="pending-sig-tag">(Approval Required)</span>
                                        )}
                                    </div>
                                    <div className="sheet-sig-line"></div>
                                    <span className="sheet-sig-caption">Signature of the Student</span>
                                </div>
                                <div className="sheet-signature-box right">
                                    <div className="sheet-sig-mark"></div>
                                    <div className="sheet-sig-line"></div>
                                    <span className="sheet-sig-caption">Staff In-Charge</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Declaration & Approval Section */}
            <div className={`declaration-card ${isConfirmed ? "declaration-approved" : "declaration-pending"}`}>
                <div className="declaration-header">
                    <div className="declaration-icon-badge">
                        <ShieldCheck size={22} />
                    </div>
                    <div>
                        <h4>Academic Declaration & Approval</h4>
                        <p>
                            College regulations require student verification prior to final PDF export.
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
                            entirely my own work and meet course laboratory guidelines.
                        </span>
                    </label>

                    <div className="declaration-meta-row">
                        <div className="declaration-date-group">
                            <label htmlFor="declDate">Declaration Date:</label>
                            <DatePicker
                                id="declDate"
                                value={record.declaration?.date || ""}
                                onChange={handleDeclarationDateChange}
                                ariaLabel="Declaration date"
                                className="declaration-date-picker"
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

                {/* PDF Action Bar: Preview in Browser Window + Download PDF */}
                <div className="declaration-actions">
                    <div className="preview-action-buttons-row">
                        <button
                            type="button"
                            className="btn btn-outline btn-lg btn-preview-window"
                            disabled={isGeneratingBrowserPreview}
                            onClick={handleOpenBrowserPreview}
                            title="Open live PDF preview in a dedicated browser window"
                        >
                            {isGeneratingBrowserPreview ? (
                                <>
                                    <RefreshCw className="animate-spin" size={18} />
                                    <span>Generating Preview...</span>
                                </>
                            ) : (
                                <>
                                    <Monitor size={18} />
                                    <span>Preview in Browser Window</span>
                                </>
                            )}
                        </button>

                        <button
                            type="button"
                            className="btn btn-secondary btn-lg btn-new-tab"
                            disabled={isGeneratingBrowserPreview}
                            onClick={handleOpenNewWindowDirectly}
                            title="Open full PDF preview in a separate browser tab"
                        >
                            <ExternalLink size={18} />
                            <span>Open in New Tab</span>
                        </button>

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
                                    <span>Downloading PDF...</span>
                                </>
                            ) : (
                                <>
                                    <Download size={18} />
                                    <span>Download PDF</span>
                                </>
                            )}
                        </button>
                    </div>

                    {!isConfirmed && (
                        <p className="approval-warning-text">
                            * Please review your experiment details and check the confirmation box above to download the PDF. You can preview in your browser window anytime.
                        </p>
                    )}
                </div>
            </div>

            {/* In-Browser PDF Preview Modal */}
            <PdfPreviewModal
                isOpen={isPreviewModalOpen}
                onClose={() => setIsPreviewModalOpen(false)}
                pdfBlobUrl={previewPdfBlobUrl}
                record={record}
                onDownload={() => onDownloadPdf(record)}
                isLoading={isGeneratingBrowserPreview}
            />
        </div>
    );
}
