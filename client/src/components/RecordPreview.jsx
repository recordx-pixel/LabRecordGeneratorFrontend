import React, { useEffect, useRef, useState } from "react";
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
    FileText,
    Search,
    X,
    BookOpen,
    FolderGit2,
    GitFork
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
    const [viewMode, setViewMode] = useState("editor"); // "editor" | "preview"
    const [matchFilter, setMatchFilter] = useState("all"); // "all" | "matched" | "unmatched"
    const [searchQuery, setSearchQuery] = useState("");
    const [pickingExpIndex, setPickingExpIndex] = useState(null);

    const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
    const [previewPdfBlobUrl, setPreviewPdfBlobUrl] = useState(null);
    const [isGeneratingBrowserPreview, setIsGeneratingBrowserPreview] = useState(false);
    const [previewError, setPreviewError] = useState("");
    const [forkState, setForkState] = useState(""); // "" | "all" | "mismatched" | `row:${idx}`
    const [forkNotice, setForkNotice] = useState({ type: "", text: "" });
    const blobUrlRef = useRef(null);

    useEffect(() => {
        return () => {
            if (blobUrlRef.current) {
                window.URL.revokeObjectURL(blobUrlRef.current);
                blobUrlRef.current = null;
            }
        };
    }, []);

    if (!record) return null;

    const loadBackendPdfPreview = async () => {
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
            if (blobUrlRef.current) {
                window.URL.revokeObjectURL(blobUrlRef.current);
            }
            blobUrlRef.current = url;
            setPreviewPdfBlobUrl(url);
            return url;
        } catch (err) {
            console.error("Backend PDF preview error:", err);
            setPreviewError(err.message || "Failed to generate PDF preview.");
            return null;
        } finally {
            setIsGeneratingBrowserPreview(false);
        }
    };

    const openPdfPreviewTab = () => {
        setViewMode("preview");
        loadBackendPdfPreview();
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

    const handleForkExperiments = async (mode, singleIndex = null) => {
        const sourceList = Array.isArray(record.experiments) ? record.experiments : [];
        let targetIndices = [];

        if (mode === "single" && singleIndex !== null) {
            targetIndices = [singleIndex];
        } else if (mode === "mismatched") {
            targetIndices = sourceList
                .map((exp, idx) => (!exp.matched ? idx : -1))
                .filter((idx) => idx >= 0);
        } else {
            targetIndices = sourceList.map((_exp, idx) => idx);
        }

        const items = targetIndices
            .map((idx) => ({ idx, exp: sourceList[idx] }))
            .filter(({ exp }) => Boolean(exp?.templateGithubUrl || exp?.githubUrl))
            .map(({ idx, exp }) => ({
                idx,
                experimentNumber: exp.experimentNumber,
                templateGithubUrl: exp.templateGithubUrl || exp.githubUrl,
                isFile: Boolean(exp.isFile),
                filePath: exp.filePath || ""
            }));

        if (items.length === 0) {
            setForkNotice({
                type: "error",
                text: "No source GitHub URLs are available to fork for the selected experiments."
            });
            return;
        }

        setForkNotice({ type: "", text: "" });
        setForkState(mode === "single" ? `row:${singleIndex}` : mode);

        try {
            const response = await api.forkGitHubRepositories({
                items: items.map(({ experimentNumber, templateGithubUrl, isFile, filePath }) => ({
                    experimentNumber,
                    templateGithubUrl,
                    isFile,
                    filePath
                }))
            });

            const results = Array.isArray(response.results) ? response.results : [];
            setRecord((prev) => {
                const updated = [...prev.experiments];
                items.forEach(({ idx }, resultPos) => {
                    const r = results[resultPos];
                    if (r && r.status === "forked" && r.forkedUrl) {
                        updated[idx] = {
                            ...updated[idx],
                            githubUrl: r.forkedUrl,
                            repositoryName: r.forkedRepoName || updated[idx].repositoryName,
                            matched: true,
                            matchedBy: "forked",
                            matchScore: 100
                        };
                    }
                });
                return { ...prev, experiments: updated };
            });

            const firstError = results.find((r) => r.status === "error")?.error;
            if (response.forkedCount > 0 && response.failedCount === 0) {
                setForkNotice({
                    type: "success",
                    text: `Forked ${response.forkedCount} ${response.forkedCount === 1 ? "experiment" : "experiments"} to @${response.accountUsername} and linked URLs automatically.`
                });
            } else if (response.forkedCount > 0) {
                setForkNotice({
                    type: "warning",
                    text: `Forked ${response.forkedCount} to @${response.accountUsername}; ${response.failedCount} failed${firstError ? ` (${firstError})` : ""}.`
                });
            } else {
                setForkNotice({
                    type: "error",
                    text: firstError || "Unable to fork selected repositories."
                });
            }
        } catch (err) {
            setForkNotice({
                type: "error",
                text: err.message || "Unable to fork repositories."
            });
        } finally {
            setForkState("");
        }
    };

    const handleOpenBrowserPreview = async () => {
        setIsPreviewModalOpen(true);
        await loadBackendPdfPreview();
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
                                aria-selected={viewMode === "preview"}
                                className={`btn-mode-toggle ${viewMode === "preview" ? "active" : ""}`}
                                onClick={openPdfPreviewTab}
                            >
                                <FileText size={14} />
                                <span>PDF Preview</span>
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

                        {allExperiments.some((e) => Boolean(e.templateGithubUrl)) && (
                            <div className="fork-toolbar-actions">
                                {unmatchedCount > 0 && (
                                    <button
                                        type="button"
                                        className="btn btn-outline btn-xs"
                                        disabled={Boolean(forkState)}
                                        onClick={() => handleForkExperiments("mismatched")}
                                        title="Fork all unmatched/mismatched experiments to your connected GitHub account"
                                    >
                                        {forkState === "mismatched" ? (
                                            <RefreshCw size={12} className="animate-spin" />
                                        ) : (
                                            <GitFork size={12} />
                                        )}
                                        <span>Fork Mismatched ({unmatchedCount})</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-xs"
                                    disabled={Boolean(forkState)}
                                    onClick={() => handleForkExperiments("all")}
                                    title="Fork all experiment repositories to your connected GitHub account"
                                >
                                    {forkState === "all" ? (
                                        <RefreshCw size={12} className="animate-spin" />
                                    ) : (
                                        <GitFork size={12} />
                                    )}
                                    <span>Fork All</span>
                                </button>
                            </div>
                        )}
                    </div>

                    {forkNotice.text && (
                        <div
                            className={`form-error-banner fork-notice-banner ${forkNotice.type === "success" ? "fork-notice-success" : ""}`}
                            role="status"
                        >
                            {forkNotice.type === "success" ? (
                                <CheckCircle2 size={15} />
                            ) : (
                                <AlertCircle size={15} />
                            )}
                            <span>{forkNotice.text}</span>
                            <button
                                type="button"
                                className="search-clear-btn"
                                onClick={() => setForkNotice({ type: "", text: "" })}
                                aria-label="Dismiss fork notice"
                            >
                                <X size={13} />
                            </button>
                        </div>
                    )}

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
                                                                {exp.matched && exp.templateGithubUrl && (
                                                                    <button
                                                                        type="button"
                                                                        className="btn-icon primary"
                                                                        disabled={Boolean(forkState)}
                                                                        onClick={() =>
                                                                            handleForkExperiments("single", originalIndex)
                                                                        }
                                                                        title="Fork original template repo to your GitHub"
                                                                        aria-label={`Fork experiment ${originalIndex + 1} repository`}
                                                                    >
                                                                        {forkState === `row:${originalIndex}` ? (
                                                                            <RefreshCw size={13} className="animate-spin" />
                                                                        ) : (
                                                                            <GitFork size={13} />
                                                                        )}
                                                                    </button>
                                                                )}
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
                                                            <div className="repo-row-helper-actions">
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
                                                                            ? `Select repo (${availableRepositories.length})`
                                                                            : "Browse repos"}
                                                                    </span>
                                                                </button>

                                                                {exp.templateGithubUrl && (
                                                                    <button
                                                                        type="button"
                                                                        className="btn btn-secondary btn-xs btn-select-repo"
                                                                        disabled={Boolean(forkState)}
                                                                        onClick={() =>
                                                                            handleForkExperiments("single", originalIndex)
                                                                        }
                                                                        title={`Fork ${exp.templateGithubUrl} to your GitHub`}
                                                                    >
                                                                        {forkState === `row:${originalIndex}` ? (
                                                                            <RefreshCw size={12} className="animate-spin" />
                                                                        ) : (
                                                                            <GitFork size={12} />
                                                                        )}
                                                                        <span>Fork</span>
                                                                    </button>
                                                                )}
                                                            </div>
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
            ) : (
                /* Live React Preview powered by backend pdfService.js */
                <section className="panel backend-pdf-preview-panel" aria-label="Live PDF record preview">
                    <div className="panel-header">
                        <div className="panel-header-info">
                            <h3>
                                <FileText size={17} className="text-primary" />
                                <span>Official PDF Preview</span>
                            </h3>
                            <p>Rendered live from your edited record using the backend PDF service.</p>
                        </div>
                        <div className="form-actions">
                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={loadBackendPdfPreview}
                                disabled={isGeneratingBrowserPreview}
                            >
                                <RefreshCw size={14} className={isGeneratingBrowserPreview ? "animate-spin" : ""} />
                                <span>Refresh</span>
                            </button>
                            <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                disabled={!previewPdfBlobUrl}
                                onClick={() => {
                                    if (previewPdfBlobUrl) {
                                        window.open(previewPdfBlobUrl, "_blank", "noopener,noreferrer");
                                    }
                                }}
                            >
                                <ExternalLink size={14} />
                                <span>Open Tab</span>
                            </button>
                        </div>
                    </div>

                    <div className="panel-body">
                        {isGeneratingBrowserPreview ? (
                            <div className="backend-pdf-preview-state">
                                <RefreshCw className="animate-spin text-primary" size={26} />
                                <p>Rendering official PDF via backend...</p>
                            </div>
                        ) : previewPdfBlobUrl ? (
                            <div className="backend-pdf-preview-frame-wrap">
                                <iframe
                                    src={`${previewPdfBlobUrl}#toolbar=1&navpanes=0&scrollbar=1`}
                                    className="backend-pdf-preview-iframe"
                                    title="Official Laboratory Record PDF Preview"
                                />
                            </div>
                        ) : (
                            <div className="backend-pdf-preview-state">
                                <FileText size={28} className="text-muted" />
                                <p>{previewError || "Click Refresh to render the PDF preview."}</p>
                                <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={loadBackendPdfPreview}
                                >
                                    <RefreshCw size={14} />
                                    <span>Render Preview</span>
                                </button>
                            </div>
                        )}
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
