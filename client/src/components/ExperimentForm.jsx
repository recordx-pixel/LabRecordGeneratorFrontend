import React, { useEffect, useState } from "react";
import { Plus, Check, X, AlertCircle, Tag, FolderGit2, FileText } from "lucide-react";

function detectFileUrl(url) {
    return /^https?:\/\/(www\.)?github\.com\/[^/]+\/[^/]+\/(blob|tree)\/[^/]+/i.test(
        String(url || "").trim()
    );
}

function parseKeywordList(raw) {
    const items = Array.isArray(raw) ? raw : String(raw || "").split(",");
    const seen = new Set();
    const result = [];
    for (const item of items) {
        const cleaned = String(item || "").trim().toLowerCase().slice(0, 60);
        if (cleaned && !seen.has(cleaned)) {
            seen.add(cleaned);
            result.push(cleaned);
            if (result.length >= 25) break;
        }
    }
    return result;
}

export default function ExperimentForm({
    editingExperiment,
    onSubmit,
    onCancel,
    isLoading
}) {
    const [experimentNumber, setExperimentNumber] = useState("");
    const [experimentTitle, setExperimentTitle] = useState("");
    const [githubUrl, setGithubUrl] = useState("");
    const [targetType, setTargetType] = useState("repo"); // "repo" | "file"
    const [keywords, setKeywords] = useState([]);
    const [keywordInput, setKeywordInput] = useState("");
    const [editingChipIndex, setEditingChipIndex] = useState(null);
    const [editingChipValue, setEditingChipValue] = useState("");
    const [error, setError] = useState("");

    const isEditing = Boolean(editingExperiment && editingExperiment._id);

    useEffect(() => {
        if (editingExperiment) {
            setExperimentNumber(editingExperiment.experimentNumber ?? "");
            setExperimentTitle(editingExperiment.experimentTitle ?? "");
            setGithubUrl(editingExperiment.githubUrl ?? "");
            const inferredFile =
                typeof editingExperiment.isFile === "boolean"
                    ? editingExperiment.isFile
                    : detectFileUrl(editingExperiment.githubUrl);
            setTargetType(inferredFile ? "file" : "repo");
            setKeywords(parseKeywordList(editingExperiment.keywords || []));
        } else {
            setExperimentNumber("");
            setExperimentTitle("");
            setGithubUrl("");
            setTargetType("repo");
            setKeywords([]);
        }
        setKeywordInput("");
        setEditingChipIndex(null);
        setEditingChipValue("");
        setError("");
    }, [editingExperiment]);

    const addKeywordsFromInput = (raw = keywordInput) => {
        const parsed = parseKeywordList([...keywords, ...parseKeywordList(raw)]);
        setKeywords(parsed);
        setKeywordInput("");
    };

    const handleKeywordKeyDown = (e) => {
        if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            if (keywordInput.trim()) {
                addKeywordsFromInput();
            }
        } else if (e.key === "Backspace" && !keywordInput && keywords.length > 0) {
            setKeywords((prev) => prev.slice(0, -1));
        }
    };

    const handleRemoveKeyword = (idx) => {
        setKeywords((prev) => prev.filter((_, i) => i !== idx));
        if (editingChipIndex === idx) {
            setEditingChipIndex(null);
            setEditingChipValue("");
        }
    };

    const handleSaveEditedChip = (idx) => {
        const cleaned = editingChipValue.trim().toLowerCase().slice(0, 60);
        if (!cleaned) {
            handleRemoveKeyword(idx);
            return;
        }
        setKeywords((prev) =>
            parseKeywordList(prev.map((kw, i) => (i === idx ? cleaned : kw)))
        );
        setEditingChipIndex(null);
        setEditingChipValue("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const num = Number(experimentNumber);
        const title = experimentTitle.trim();
        const url = githubUrl.trim();

        if (!experimentNumber || Number.isNaN(num) || num < 1) {
            setError("Please enter a valid experiment number (1 or greater).");
            return;
        }
        if (!title) {
            setError("Experiment title is required.");
            return;
        }
        if (!url || !/^https?:\/\//i.test(url)) {
            setError("Please enter a valid GitHub URL starting with https://.");
            return;
        }
        const urlIsFile = detectFileUrl(url);
        if (targetType === "file" && !urlIsFile) {
            setError(
                "File type requires a GitHub /blob/ or /tree/ link (e.g. https://github.com/owner/repo/blob/main/exp-01.md)."
            );
            return;
        }
        if (targetType === "repo" && urlIsFile) {
            setError(
                "Switch Target Type to \"File in Repo (.md)\" for /blob/ or /tree/ links, or enter the root repository URL."
            );
            return;
        }

        // Include any un-committed text in the keyword input box on submit
        const finalKeywords = keywordInput.trim()
            ? parseKeywordList([...keywords, ...parseKeywordList(keywordInput)])
            : keywords;

        try {
            await onSubmit({
                experimentNumber: num,
                experimentTitle: title,
                githubUrl: url,
                isRepo: targetType === "repo",
                isFile: targetType === "file",
                keywords: finalKeywords
            });

            if (!isEditing) {
                setExperimentNumber("");
                setExperimentTitle("");
                setGithubUrl("");
                setTargetType("repo");
                setKeywords([]);
                setKeywordInput("");
            }
        } catch (err) {
            setError(err.message || "Failed to save experiment.");
        }
    };

    return (
        <div className="experiment-form-card">
            <div className="form-card-header">
                <h4>{isEditing ? "Edit Experiment" : "Add New Experiment"}</h4>
                {onCancel && (
                    <button
                        type="button"
                        className="btn-icon-close"
                        onClick={onCancel}
                        title="Close form"
                        aria-label="Close experiment form"
                    >
                        <X size={16} />
                    </button>
                )}
            </div>

            <form onSubmit={handleSubmit} noValidate>
                {error && (
                    <div className="form-error-banner" role="alert">
                        <AlertCircle size={15} />
                        <span>{error}</span>
                    </div>
                )}

                <div className="form-grid">
                    <div className="form-group">
                        <label htmlFor="expNum">Experiment Number</label>
                        <input
                            id="expNum"
                            type="number"
                            min="1"
                            className="form-control tabular-nums"
                            value={experimentNumber}
                            onChange={(e) => {
                                setExperimentNumber(e.target.value);
                                if (error) setError("");
                            }}
                            placeholder="1"
                            required
                        />
                    </div>

                    <div className="form-group span-2">
                        <label htmlFor="expTitle">Experiment Title</label>
                        <input
                            id="expTitle"
                            type="text"
                            className="form-control"
                            value={experimentTitle}
                            onChange={(e) => {
                                setExperimentTitle(e.target.value);
                                if (error) setError("");
                            }}
                            placeholder="e.g. ER Diagram Design"
                            required
                        />
                    </div>

                    <div className="form-group span-full">
                        <label>GitHub Link Type</label>
                        <div className="target-type-switch" role="group" aria-label="Experiment GitHub link type">
                            <button
                                type="button"
                                className={`target-type-btn ${targetType === "repo" ? "active" : ""}`}
                                aria-pressed={targetType === "repo"}
                                onClick={() => {
                                    setTargetType("repo");
                                    if (error) setError("");
                                }}
                            >
                                <FolderGit2 size={14} aria-hidden="true" />
                                <span>GitHub Repository</span>
                            </button>
                            <button
                                type="button"
                                className={`target-type-btn ${targetType === "file" ? "active" : ""}`}
                                aria-pressed={targetType === "file"}
                                onClick={() => {
                                    setTargetType("file");
                                    if (error) setError("");
                                }}
                            >
                                <FileText size={14} aria-hidden="true" />
                                <span>File in Repo (.md)</span>
                            </button>
                        </div>
                    </div>

                    <div className="form-group span-full">
                        <label htmlFor="expUrl">
                            {targetType === "file"
                                ? "GitHub File URL (.md)"
                                : "GitHub Repository URL"}
                        </label>
                        <input
                            id="expUrl"
                            type="url"
                            className="form-control"
                            value={githubUrl}
                            onChange={(e) => {
                                const nextUrl = e.target.value;
                                setGithubUrl(nextUrl);
                                if (detectFileUrl(nextUrl)) {
                                    setTargetType("file");
                                }
                                if (error) setError("");
                            }}
                            placeholder={
                                targetType === "file"
                                    ? "https://github.com/owner/repo/blob/main/Experiment5/README.md"
                                    : "https://github.com/organization/repository-name"
                            }
                            required
                        />
                        <span className="input-hint">
                            {targetType === "file"
                                ? "Matches this experiment to the corresponding .md file inside the student's repository."
                                : "Matches this experiment to a dedicated student repository by name, keywords, or README."}
                        </span>
                    </div>

                    <div className="form-group span-full">
                        <label htmlFor="expKeywords">
                            <Tag size={13} className="input-icon" /> Repo Match Keywords (optional)
                        </label>
                        <div className="keyword-input-row">
                            <input
                                id="expKeywords"
                                type="text"
                                className="form-control"
                                value={keywordInput}
                                onChange={(e) => setKeywordInput(e.target.value)}
                                onKeyDown={handleKeywordKeyDown}
                                placeholder="Type keywords (e.g. er-diagram, entity relationship, exp1) and press Enter"
                            />
                            <button
                                type="button"
                                className="btn btn-secondary btn-md"
                                onClick={() => addKeywordsFromInput()}
                                disabled={!keywordInput.trim() || keywords.length >= 25}
                            >
                                <Plus size={14} />
                                <span>Add</span>
                            </button>
                        </div>

                        {keywords.length > 0 && (
                            <div className="keyword-chips-wrap" aria-label="Configured keywords">
                                {keywords.map((kw, idx) =>
                                    editingChipIndex === idx ? (
                                        <span key={`${kw}-${idx}`} className="keyword-chip-edit">
                                            <input
                                                type="text"
                                                className="keyword-chip-input"
                                                value={editingChipValue}
                                                onChange={(e) => setEditingChipValue(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                        e.preventDefault();
                                                        handleSaveEditedChip(idx);
                                                    } else if (e.key === "Escape") {
                                                        setEditingChipIndex(null);
                                                    }
                                                }}
                                                onBlur={() => handleSaveEditedChip(idx)}
                                                aria-label={`Edit keyword ${kw}`}
                                                autoFocus
                                            />
                                        </span>
                                    ) : (
                                        <span key={kw} className="keyword-chip">
                                            <button
                                                type="button"
                                                className="keyword-chip-text"
                                                onClick={() => {
                                                    setEditingChipIndex(idx);
                                                    setEditingChipValue(kw);
                                                }}
                                                title="Click to edit keyword"
                                            >
                                                {kw}
                                            </button>
                                            <button
                                                type="button"
                                                className="keyword-chip-remove"
                                                onClick={() => handleRemoveKeyword(idx)}
                                                aria-label={`Remove keyword ${kw}`}
                                                title={`Remove ${kw}`}
                                            >
                                                <X size={11} />
                                            </button>
                                        </span>
                                    )
                                )}
                            </div>
                        )}
                        <span className="input-hint">
                            Used to automatically match student repositories when the repo name differs from the exact catalog name. Click any keyword chip to rename it.
                        </span>
                    </div>
                </div>

                <div className="form-actions">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={isLoading}>
                        {isEditing ? <Check size={15} /> : <Plus size={15} />}
                        <span>
                            {isLoading
                                ? isEditing
                                    ? "Saving..."
                                    : "Adding..."
                                : isEditing
                                  ? "Save Changes"
                                  : "Add Experiment"}
                        </span>
                    </button>
                    {onCancel && (
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={onCancel}
                            disabled={isLoading}
                        >
                            Cancel
                        </button>
                    )}
                </div>
            </form>
        </div>
    );
}
