import React, { useState } from "react";
import {
    CheckCircle2,
    AlertCircle,
    Download,
    ExternalLink,
    Plus,
    Trash2,
    ShieldCheck,
    User,
    RefreshCw,
    Monitor,
    LayoutList,
    FileCheck,
    Search,
    X,
    BookOpen,
    FolderGit2,
    Code2,
    Copy,
    Check
} from "lucide-react";
import DatePicker from "./DatePicker";
import PdfPreviewModal from "./PdfPreviewModal";
import RepositoryPickerModal from "./RepositoryPickerModal";
import * as api from "../services/api";

export default function RecordPreview({
    record,
    setRecord,
    availableRepositories = [],
    isLoadingRepositories = false,
    onRefreshRepositories = null,
    githubUsername = "",
    onDownloadPdf,
    isDownloadingPdf,
    onReset
}) {
    const [viewMode, setViewMode] = useState("editor"); // "editor" | "json" | "sheet"
    const [matchFilter, setMatchFilter] = useState("all"); // "all" | "matched" | "unmatched"
    const [searchQuery, setSearchQuery] = useState("");
    const [pickingExpIndex, setPickingExpIndex] = useState(null);

    // Editable JSON Preview states
    const [jsonDraft, setJsonDraft] = useState("");
    const [jsonError, setJsonError] = useState("");
    const [jsonApplied, setJsonApplied] = useState(false);
    const [jsonCopied, setJsonCopied] = useState(false);

    const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
    const [previewPdfBlobUrl, setPreviewPdfBlobUrl] = useState(null);
    const [isGeneratingBrowserPreview, setIsGeneratingBrowserPreview] = useState(false);
    const [previewError, setPreviewError] = useState("");

    if (!record) return null;

    const openJsonView = () => {
        setJsonDraft(JSON.stringify(record, null, 2));
        setJsonError("");
        setJsonApplied(false);
        setViewMode("json");
    };

    const handleFormatJson = () => {
        try {
            const parsed = JSON.parse(jsonDraft);
            setJsonDraft(JSON.stringify(parsed, null, 2));
            setJsonError("");
        } catch (err) {
            setJsonError(`Invalid JSON: ${err.message}`);
        }
    };

    const handleCopyJson = async () => {
        try {
            await navigator.clipboard.writeText(jsonDraft);
            setJsonCopied(true);
            setTimeout(() => setJsonCopied(false), 2000);
        } catch {
            setJsonError("Unable to access clipboard. Please select and copy manually.");
        }
    };

    const handleApplyJson = () => {
        try {
            const parsed = JSON.parse(jsonDraft);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
                setJsonError("Root value must be a JSON object.");
                return;
            }
            if (!parsed.student || typeof parsed.student !== "object") {
                setJsonError("Missing or invalid 'student' object.");
                return;
            }
            if (!parsed.subject || typeof parsed.subject !== "object") {
                setJsonError("Missing or invalid 'subject' object.");
                return;
            }
            if (!Array.isArray(parsed.experiments)) {
                setJsonError("'experiments' must be an array.");
                return;
            }
            setRecord(parsed);
            setJsonDraft(JSON.stringify(parsed, null, 2));
            setJsonError("");
            setJsonApplied(true);
            setTimeout(() => setJsonApplied(false), 2500);
        } catch (err) {
            setJsonError(`Invalid JSON: ${err.message}`);
        }
    };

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

    const handleSelectRepositoryForExperiment = (index, repo) => {
        if (index === null || index === undefined || !repo) return;
        setRecord((prev) => {
            const updatedExperiments = [...prev.experiments];
            updatedExperiments[index] = {
                ...updatedExperiments[index],
                githubUrl: repo.htmlUrl || "",
                repositoryName: repo.name || updatedExperiments[index].repositoryName,
                isFile: typeof repo.isFile === "boolean" ? repo.isFile : updatedExperiments[index].isFile,
                isRepo: typeof repo.isRepo === "boolean" ? repo.isRepo : updatedExperiments[index].isRepo,
                filePath: repo.filePath ?? updatedExperiments[index].filePath ?? "",
                matchedFilePath: repo.filePath ?? null,
                matched: true
            };
            return {
                ...prev,
                experiments: updatedExperiments
            };
        });
    };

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
            const nextNum =
                prev.experiments.length > 0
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

    const handleOpenBrowserPreview = async () => {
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
            setIsPreviewModalOpen(true);
        } catch (err) {
            console.error("Browser preview error:", err);
            setPreviewError(err.message || "Failed to generate PDF preview.");
        } finally {
            setIsGeneratingBrowserPreview(false);
        }
    };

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
            setPreviewError(err.message || "Failed to open PDF preview in a new tab.");
        } finally {
            setIsGeneratingBrowserPreview(false);
        }
    };

    const allExperiments = record.experiments || [];
    const matchedCount = allExperiments.filter((e) => e.matched).length;
    const unmatchedCount = allExperiments.length - matchedCount;

    const filteredEntries = allExperiments
        .map((exp, originalIndex) => ({ exp, originalIndex }))
        .filter(({ exp }) => {
            if (matchFilter === "matched" && !exp.matched) return false;
            if (matchFilter === "unmatched" && exp.matched) return false;
            const q = searchQuery.trim().toLowerCase();
            if (!q) return true;
            return (
                (exp.experimentTitle || "").toLowerCase().includes(q) ||
                (exp.repositoryName || "").toLowerCase().includes(q) ||
                (exp.githubUrl || "").toLowerCase().includes(q) ||
                String(exp.experimentNumber || "").includes(q)
            );
        });

    return (
        <div className="record-preview-container">
            {previewError && (
                <div className="form-error-banner" role="alert">
                    <AlertCircle size={16} />
                    <span>{previewError}</span>
                </div>
            )}

            {/* Editable Student & Subject Metadata */}
            <section className="panel">
                <div className="panel-header">
                    <div className="panel-header-info">
                        <h3>
                            <User size={17} className="text-primary" />
                            <span>Record Header Details</span>
                        </h3>
                        <p>Edit student or subject details before generating the final PDF.</p>
                    </div>
                    <div className="form-actions">
                        <div className="view-mode-toggle-group" role="tablist" aria-label="Preview mode">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={viewMode === "editor"}
                                className={`btn-mode-toggle ${viewMode === "editor" ? "active" : ""}`}
                                onClick={() => setViewMode("editor")}
                            >
                                <LayoutList size={14} />
                                <span>Editor</span>
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={viewMode === "json"}
                                className={`btn-mode-toggle ${viewMode === "json" ? "active" : ""}`}
                                onClick={openJsonView}
                            >
                                <Code2 size={14} />
                                <span>JSON Preview</span>
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={viewMode === "sheet"}
                                className={`btn-mode-toggle ${viewMode === "sheet" ? "active" : ""}`}
                                onClick={() => setViewMode("sheet")}
                            >
                                <FileCheck size={14} />
                                <span>Document Sheet</span>
                            </button>
                        </div>

                        {onReset && (
                            <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={onReset}
                            >
                                <RefreshCw size={14} />
                                <span>Reset</span>
                            </button>
                        )}
                    </div>
                </div>

                {viewMode === "editor" && (
                    <div className="panel-body">
                        <div className="details-form-grid">
                            <div className="form-group">
                                <label htmlFor="editStudentName">Student Name</label>
                                <input
                                    id="editStudentName"
                                    type="text"
                                    className="form-control"
                                    value={record.student?.studentName || ""}
                                    onChange={(e) => handleStudentChange("studentName", e.target.value)}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="editRegNum">Register Number</label>
                                <input
                                    id="editRegNum"
                                    type="text"
                                    className="form-control tabular-nums"
                                    value={record.student?.registerNumber || ""}
                                    onChange={(e) => handleStudentChange("registerNumber", e.target.value)}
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
                                    required
                                />
                            </div>
                        </div>
                    </div>
                )}
            </section>

            {/* View Mode 1: Editable Experiments Data Table */}
            {viewMode === "editor" ? (
                <section className="panel">
                    <div className="panel-header">
                        <div className="panel-header-info">
                            <h3>
                                <BookOpen size={17} className="text-primary" />
                                <span>Laboratory Experiments</span>
                            </h3>
                            <p className="tabular-nums">
                                {matchedCount} matched and {unmatchedCount} unmatched out of {allExperiments.length} experiments.
                            </p>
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

                    {unmatchedCount > 0 && (
                        <div className="mismatch-banner" role="status">
                            <div className="mismatch-banner-text">
                                <AlertCircle size={15} />
                                <span>
                                    {unmatchedCount}{" "}
                                    {unmatchedCount === 1 ? "experiment did" : "experiments did"} not match automatically.
                                    Select from your public GitHub repositories to link {unmatchedCount === 1 ? "it" : "them"}.
                                </span>
                            </div>
                            <div className="mismatch-banner-actions">
                                {onRefreshRepositories && (
                                    <button
                                        type="button"
                                        className="btn btn-secondary btn-xs"
                                        onClick={onRefreshRepositories}
                                        disabled={isLoadingRepositories}
                                    >
                                        <RefreshCw
                                            size={12}
                                            className={isLoadingRepositories ? "animate-spin" : ""}
                                        />
                                        <span>Refresh repos</span>
                                    </button>
                                )}
                                {matchFilter !== "unmatched" && (
                                    <button
                                        type="button"
                                        className="btn btn-outline btn-xs"
                                        onClick={() => setMatchFilter("unmatched")}
                                    >
                                        Show unmatched ({unmatchedCount})
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="toolbar-row">
                        <div className="search-input-wrap">
                            <Search size={14} className="search-icon" aria-hidden="true" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search experiments or repositories..."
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

                        <div className="filter-pills" role="group" aria-label="Filter by repository match status">
                            <button
                                type="button"
                                className={`filter-pill ${matchFilter === "all" ? "active" : ""}`}
                                onClick={() => setMatchFilter("all")}
                            >
                                All ({allExperiments.length})
                            </button>
                            <button
                                type="button"
                                className={`filter-pill ${matchFilter === "matched" ? "active" : ""}`}
                                onClick={() => setMatchFilter("matched")}
                            >
                                Matched ({matchedCount})
                            </button>
                            <button
                                type="button"
                                className={`filter-pill ${matchFilter === "unmatched" ? "active" : ""}`}
                                onClick={() => setMatchFilter("unmatched")}
                            >
                                Unmatched ({unmatchedCount})
                            </button>
                        </div>
                    </div>

                    <div className="panel-body-flush">
                        {allExperiments.length === 0 ? (
                            <div className="empty-state">
                                <p className="empty-state-description" style={{ marginBottom: "0.75rem" }}>
                                    No experiments are listed in this record yet.
                                </p>
                                <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={handleAddExperiment}
                                >
                                    <Plus size={15} />
                                    <span>Add First Experiment</span>
                                </button>
                            </div>
                        ) : filteredEntries.length === 0 ? (
                            <div className="empty-state">
                                <p className="empty-state-description" style={{ marginBottom: 0 }}>
                                    No experiments match the current filter.
                                </p>
                            </div>
                        ) : (
                            <div className="record-table-wrap">
                                <table className="record-table">
                                    <thead>
                                        <tr>
                                            <th style={{ width: "68px" }}>No.</th>
                                            <th style={{ minWidth: "240px" }}>Experiment Title</th>
                                            <th style={{ width: "148px" }}>Date</th>
                                            <th style={{ minWidth: "260px" }}>GitHub Repository URL</th>
                                            <th style={{ width: "112px" }}>Status</th>
                                            <th style={{ width: "78px" }}>Mark</th>
                                            <th style={{ width: "48px" }} aria-label="Actions" />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredEntries.map(({ exp, originalIndex }) => (
                                            <tr key={originalIndex}>
                                                <td>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        className="table-input exp-num-input"
                                                        value={exp.experimentNumber ?? ""}
                                                        onChange={(e) =>
                                                            handleExperimentChange(
                                                                originalIndex,
                                                                "experimentNumber",
                                                                e.target.value
                                                            )
                                                        }
                                                        aria-label={`Experiment number for row ${originalIndex + 1}`}
                                                    />
                                                </td>
                                                <td>
                                                    <input
                                                        type="text"
                                                        className="table-input"
                                                        value={exp.experimentTitle || ""}
                                                        onChange={(e) =>
                                                            handleExperimentChange(
                                                                originalIndex,
                                                                "experimentTitle",
                                                                e.target.value
                                                            )
                                                        }
                                                        placeholder="Experiment title"
                                                        aria-label={`Title for experiment ${originalIndex + 1}`}
                                                    />
                                                </td>
                                                <td>
                                                    <DatePicker
                                                        value={exp.date || ""}
                                                        onChange={(val) =>
                                                            handleExperimentChange(originalIndex, "date", val)
                                                        }
                                                        ariaLabel={`Date for experiment ${originalIndex + 1}`}
                                                    />
                                                </td>
                                                <td>
                                                    <div className="url-cell-stack">
                                                        <div className="url-input-group url-input-group-multiline">
                                                            <textarea
                                                                rows={2}
                                                                className="table-input table-url-textarea"
                                                                value={exp.githubUrl || ""}
                                                                onChange={(e) =>
                                                                    handleExperimentChange(
                                                                        originalIndex,
                                                                        "githubUrl",
                                                                        e.target.value.replace(/[\r\n]+/g, "")
                                                                    )
                                                                }
                                                                onKeyDown={(e) => {
                                                                    if (e.key === "Enter") {
                                                                        e.preventDefault();
                                                                    }
                                                                }}
                                                                placeholder="https://github.com/user/repo"
                                                                aria-label={`GitHub URL for experiment ${originalIndex + 1}`}
                                                            />
                                                            <div className="url-input-actions">
                                                                {availableRepositories.length > 0 && exp.matched && (
                                                                    <button
                                                                        type="button"
                                                                        className="btn-icon primary"
                                                                        onClick={() => setPickingExpIndex(originalIndex)}
                                                                        title="Change repository from your list"
                                                                        aria-label={`Change repository for experiment ${originalIndex + 1}`}
                                                                    >
                                                                        <FolderGit2 size={14} />
                                                                    </button>
                                                                )}
                                                                {exp.githubUrl && (
                                                                    <a
                                                                        href={exp.githubUrl}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="btn-icon primary"
                                                                        title="Open repository in GitHub"
                                                                        aria-label={`Open GitHub link for experiment ${originalIndex + 1}`}
                                                                    >
                                                                        <ExternalLink size={14} />
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {!exp.matched && (
                                                            <button
                                                                type="button"
                                                                className="btn btn-outline btn-xs btn-select-repo"
                                                                onClick={() => {
                                                                    if (
                                                                        availableRepositories.length === 0 &&
                                                                        onRefreshRepositories
                                                                    ) {
                                                                        onRefreshRepositories();
                                                                    }
                                                                    setPickingExpIndex(originalIndex);
                                                                }}
                                                            >
                                                                <FolderGit2 size={12} />
                                                                <span>
                                                                    {availableRepositories.length > 0
                                                                        ? `Select from your repos (${availableRepositories.length})`
                                                                        : "Browse your repos"}
                                                                </span>
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                                <td>
                                                    {exp.matched ? (
                                                        <span className="badge-match-success" title={exp.repositoryName}>
                                                            <CheckCircle2 size={12} />
                                                            <span>Matched</span>
                                                        </span>
                                                    ) : (
                                                        <span className="badge-match-warning" title="No matching repository found">
                                                            <AlertCircle size={12} />
                                                            <span>Unmatched</span>
                                                        </span>
                                                    )}
                                                </td>
                                                <td>
                                                    <input
                                                        type="text"
                                                        className="table-input mark-input"
                                                        value={exp.mark || ""}
                                                        onChange={(e) =>
                                                            handleExperimentChange(
                                                                originalIndex,
                                                                "mark",
                                                                e.target.value
                                                            )
                                                        }
                                                        placeholder="—"
                                                        aria-label={`Mark for experiment ${originalIndex + 1}`}
                                                    />
                                                </td>
                                                <td className="col-right">
                                                    <button
                                                        type="button"
                                                        className="btn-icon danger"
                                                        onClick={() => handleDeleteExperiment(originalIndex)}
                                                        title="Remove experiment"
                                                        aria-label={`Remove experiment ${originalIndex + 1}`}
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </section>
            ) : viewMode === "json" ? (
                /* View Mode 2: Editable JSON Preview */
                <section className="panel" aria-label="Editable JSON record preview">
                    <div className="json-editor-header">
                        <div className="json-editor-status">
                            <Code2 size={15} className="text-primary" aria-hidden="true" />
                            <span>Editable Record JSON</span>
                            {jsonApplied && (
                                <span className="status-badge-success">
                                    <CheckCircle2 size={12} />
                                    <span>Changes applied</span>
                                </span>
                            )}
                            {jsonError && (
                                <span className="badge badge-neutral" style={{ color: "var(--danger-text)" }}>
                                    Syntax error
                                </span>
                            )}
                        </div>
                        <div className="modal-footer-group">
                            <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={handleFormatJson}
                            >
                                Format
                            </button>
                            <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={handleCopyJson}
                            >
                                {jsonCopied ? <Check size={12} /> : <Copy size={12} />}
                                <span>{jsonCopied ? "Copied" : "Copy"}</span>
                            </button>
                            <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={openJsonView}
                            >
                                Reset JSON
                            </button>
                            <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                onClick={handleApplyJson}
                            >
                                Apply Changes
                            </button>
                        </div>
                    </div>

                    <label htmlFor="record-json-editor" className="sr-only">
                        Editable JSON representation of the laboratory record
                    </label>
                    <textarea
                        id="record-json-editor"
                        className="json-editor-textarea"
                        value={jsonDraft}
                        onChange={(e) => {
                            setJsonDraft(e.target.value);
                            if (jsonError) setJsonError("");
                            if (jsonApplied) setJsonApplied(false);
                        }}
                        spellCheck={false}
                        aria-invalid={Boolean(jsonError)}
                        aria-describedby={jsonError ? "record-json-error" : undefined}
                    />

                    {jsonError && (
                        <div id="record-json-error" className="json-editor-error" role="alert">
                            <AlertCircle size={14} />
                            <span>{jsonError}</span>
                        </div>
                    )}
                </section>
            ) : (
                /* View Mode 3: Formatted Academic Sheet */
                <section className="document-sheet-container">
                    <div className="sheet-info-note">
                        <FileCheck size={16} />
                        <span>
                            On-screen preview of the academic record layout. Use <strong>Preview PDF</strong> below to inspect the compiled document.
                        </span>
                    </div>

                    <div className="academic-sheet">
                        <div className="sheet-header">
                            <h2 className="sheet-college-name">SRI ESHWAR COLLEGE OF ENGINEERING</h2>
                            <p className="sheet-college-sub">
                                (An Autonomous Institution, Affiliated to Anna University, Chennai)
                            </p>
                            <p className="sheet-dept-name">
                                DEPARTMENT OF COMPUTER SCIENCE AND ENGINEERING
                            </p>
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
                                <span className="sheet-val">
                                    {record.declaration?.date || "—"}
                                </span>
                            </div>
                        </div>

                        <div className="sheet-index-section">
                            <h4 className="sheet-index-title">INDEX OF LABORATORY EXPERIMENTS</h4>
                            <div className="table-responsive">
                                <table className="sheet-table">
                                    <thead>
                                        <tr>
                                            <th style={{ width: "52px" }}>Ex. No</th>
                                            <th style={{ width: "98px" }}>Date</th>
                                            <th>Name of the Experiment</th>
                                            <th>GitHub Repository</th>
                                            <th style={{ width: "64px" }}>Mark</th>
                                            <th style={{ width: "86px" }}>Signature</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {allExperiments.map((exp, idx) => (
                                            <tr key={idx}>
                                                <td style={{ textAlign: "center", fontWeight: "700" }}>
                                                    {exp.experimentNumber || idx + 1}
                                                </td>
                                                <td style={{ fontSize: "0.78rem" }}>{exp.date || "—"}</td>
                                                <td style={{ fontWeight: "600" }}>{exp.experimentTitle}</td>
                                                <td style={{ fontSize: "0.75rem", wordBreak: "break-all" }}>
                                                    {exp.githubUrl || exp.repositoryName || "—"}
                                                </td>
                                                <td style={{ textAlign: "center", fontWeight: "700" }}>
                                                    {exp.mark || "—"}
                                                </td>
                                                <td style={{ textAlign: "center" }} />
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="sheet-declaration-section">
                            <h4 className="sheet-decl-title">STUDENT DECLARATION</h4>
                            <p className="sheet-decl-text">
                                I hereby declare that the laboratory exercises and GitHub repositories
                                documented in this record are authentic, tested, and completed by me for
                                the course {record.subject?.subjectCode} — {record.subject?.subjectName}{" "}
                                during the academic period.
                            </p>
                            <div className="sheet-signature-grid">
                                <div className="sheet-signature-box">
                                    <div className="sheet-sig-mark">
                                        {isConfirmed ? (
                                            <span className="digitally-approved-tag">
                                                Confirmed: {record.student?.studentName}
                                            </span>
                                        ) : (
                                            <span className="pending-sig-tag">Approval pending</span>
                                        )}
                                    </div>
                                    <div className="sheet-sig-line" />
                                    <span className="sheet-sig-caption">Signature of the Student</span>
                                </div>
                                <div className="sheet-signature-box right">
                                    <div className="sheet-sig-mark" />
                                    <div className="sheet-sig-line" />
                                    <span className="sheet-sig-caption">Staff In-Charge</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* Declaration & Prominent PDF Export Section */}
            <section
                id="record-declaration-section"
                className={`declaration-card ${isConfirmed ? "declaration-approved" : ""}`}
            >
                <div className="declaration-header">
                    <div className="declaration-header-left">
                        <div className="declaration-icon-badge" aria-hidden="true">
                            <ShieldCheck size={18} />
                        </div>
                        <div>
                            <h4>Academic Declaration &amp; PDF Export</h4>
                            <p>Confirm authenticity before downloading the official PDF record.</p>
                        </div>
                    </div>

                    {isConfirmed ? (
                        <span className="status-badge-success">
                            <CheckCircle2 size={13} />
                            <span>Approved for export</span>
                        </span>
                    ) : (
                        <span className="status-badge-warning">
                            <AlertCircle size={13} />
                            <span>Approval required</span>
                        </span>
                    )}
                </div>

                <div className="declaration-body">
                    <label className="checkbox-container" htmlFor="approvalCheckbox">
                        <input
                            type="checkbox"
                            checked={isConfirmed}
                            onChange={handleToggleConfirmation}
                            className="custom-checkbox"
                            id="approvalCheckbox"
                        />
                        <span className="checkbox-label-text">
                            <strong>I confirm</strong> that the experiments and GitHub repository links
                            listed above are my own work and satisfy course laboratory guidelines.
                        </span>
                    </label>

                    <div className="declaration-meta-row">
                        <div className="declaration-date-group">
                            <label htmlFor="declDate">Declaration Date</label>
                            <DatePicker
                                id="declDate"
                                value={record.declaration?.date || ""}
                                onChange={handleDeclarationDateChange}
                                ariaLabel="Declaration date"
                                className="declaration-date-picker"
                            />
                        </div>

                        {!isConfirmed && (
                            <span className="approval-warning-text">
                                Check the confirmation box above to enable PDF download.
                            </span>
                        )}
                    </div>
                </div>

                <div className="declaration-footer">
                    <div className="declaration-actions-group">
                        <button
                            type="button"
                            className="btn btn-secondary btn-md"
                            disabled={isGeneratingBrowserPreview}
                            onClick={handleOpenBrowserPreview}
                        >
                            {isGeneratingBrowserPreview ? (
                                <RefreshCw className="animate-spin" size={15} />
                            ) : (
                                <Monitor size={15} />
                            )}
                            <span>Preview PDF</span>
                        </button>

                        <button
                            type="button"
                            className="btn btn-outline btn-md"
                            disabled={isGeneratingBrowserPreview}
                            onClick={handleOpenNewWindowDirectly}
                        >
                            <ExternalLink size={15} />
                            <span>Open in New Tab</span>
                        </button>
                    </div>

                    <button
                        type="button"
                        className={`btn btn-lg ${isConfirmed ? "btn-primary" : "btn-secondary btn-disabled"}`}
                        disabled={!isConfirmed || isDownloadingPdf}
                        onClick={() => onDownloadPdf(record)}
                    >
                        {isDownloadingPdf ? (
                            <>
                                <RefreshCw className="animate-spin" size={16} />
                                <span>Generating PDF...</span>
                            </>
                        ) : (
                            <>
                                <Download size={16} />
                                <span>Download Official PDF</span>
                            </>
                        )}
                    </button>
                </div>
            </section>

            <RepositoryPickerModal
                isOpen={pickingExpIndex !== null}
                onClose={() => setPickingExpIndex(null)}
                repositories={availableRepositories}
                experiment={pickingExpIndex !== null ? allExperiments[pickingExpIndex] : null}
                onSelect={(repo) => handleSelectRepositoryForExperiment(pickingExpIndex, repo)}
                onRefresh={onRefreshRepositories}
                isLoading={isLoadingRepositories}
                githubUsername={githubUsername || record.student?.githubUsername || ""}
            />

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
