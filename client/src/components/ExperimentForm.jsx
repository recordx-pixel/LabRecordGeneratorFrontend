import React, { useEffect, useRef, useState } from "react";
import { Plus, Check, X, AlertCircle, FolderGit2, FileText, Upload, Trash2, RefreshCw } from "lucide-react";
import { fetchExperimentReadmeFromUrl } from "../services/api";

function detectFileUrl(url) {
    return /^https?:\/\/(www\.)?github\.com\/[^/]+\/[^/]+\/(blob|tree)\/[^/]+/i.test(
        String(url || "").trim()
    );
}

function parseRepoNameList(raw) {
    const items = Array.isArray(raw) ? raw : String(raw || "").split(/[,\n]+/);
    const seen = new Set();
    const result = [];
    for (const item of items) {
        const cleaned = String(item || "").trim().replace(/\.git$/i, "").slice(0, 120);
        const lower = cleaned.toLowerCase();
        if (cleaned && !seen.has(lower)) {
            seen.add(lower);
            result.push(cleaned);
            if (result.length >= 20) break;
        }
    }
    return result;
}

const MAX_README_FILE_BYTES = 512 * 1024; // 512 KB

export default function ExperimentForm({
    editingExperiment,
    onSubmit,
    onCancel,
    isLoading
}) {
    const fileInputRef = useRef(null);
    const [experimentNumber, setExperimentNumber] = useState("");
    const [experimentTitle, setExperimentTitle] = useState("");
    const [githubUrl, setGithubUrl] = useState("");
    const [targetType, setTargetType] = useState("repo"); // "repo" | "file"
    const [exactRepoNames, setExactRepoNames] = useState([]);
    const [repoNameInput, setRepoNameInput] = useState("");
    const [readmeContent, setReadmeContent] = useState("");
    const [readmeFileName, setReadmeFileName] = useState("");
    const [readmeHeadingCount, setReadmeHeadingCount] = useState(0);
    const [readmeStatus, setReadmeStatus] = useState(""); // "" | "fetched" | "manual" | "missing"
    const [readmeWarning, setReadmeWarning] = useState("");
    const [fetchingReadme, setFetchingReadme] = useState(false);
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
            setExactRepoNames(parseRepoNameList(editingExperiment.exactRepoNames || []));
            setReadmeContent(editingExperiment.readmeContent || "");
            setReadmeFileName(editingExperiment.readmeFileName || "");
            setReadmeHeadingCount(
                Array.isArray(editingExperiment.readmeHeadings)
                    ? editingExperiment.readmeHeadings.length
                    : 0
            );
        } else {
            setExperimentNumber("");
            setExperimentTitle("");
            setGithubUrl("");
            setTargetType("repo");
            setExactRepoNames([]);
            setReadmeContent("");
            setReadmeFileName("");
            setReadmeHeadingCount(0);
        }
        setRepoNameInput("");
        setReadmeStatus(editingExperiment?.readmeContent ? "manual" : "");
        setReadmeWarning("");
        setError("");
    }, [editingExperiment]);

    const handleReadmeFileChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setError("");

        if (file.size > MAX_README_FILE_BYTES) {
            setError("README file is too large (maximum 512 KB).");
            e.target.value = "";
            return;
        }

        try {
            const text = await file.text();
            setReadmeContent(text);
            setReadmeFileName(file.name);
            const headings = text.split(/\r?\n/).filter((line) => /^#{1,6}\s+/.test(line)).length;
            setReadmeHeadingCount(headings);
            setReadmeStatus("manual");
            setReadmeWarning("");
        } catch {
            setError("Unable to read the selected README file.");
        } finally {
            e.target.value = "";
        }
    };

    const addExactRepoNames = (raw = repoNameInput) => {
        const merged = parseRepoNameList([...exactRepoNames, ...parseRepoNameList(raw)]);
        setExactRepoNames(merged);
        setRepoNameInput("");
    };

    const handleRepoNameKeyDown = (e) => {
        if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            if (repoNameInput.trim()) {
                addExactRepoNames();
            }
        } else if (e.key === "Backspace" && !repoNameInput && exactRepoNames.length > 0) {
            setExactRepoNames((prev) => prev.slice(0, -1));
        }
    };

    const handleClearReadme = () => {
        setReadmeContent("");
        setReadmeFileName("");
        setReadmeHeadingCount(0);
        setReadmeStatus("");
        setReadmeWarning("");
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleFetchReadmeFromGithub = async () => {
        const url = githubUrl.trim();
        if (!url || !/^https?:\/\//i.test(url)) {
            setError("Enter a valid GitHub URL first to fetch its README.");
            return;
        }
        setError("");
        setReadmeWarning("");
        setFetchingReadme(true);
        try {
            const result = await fetchExperimentReadmeFromUrl(url, {
                isRepo: targetType === "repo",
                isFile: targetType === "file"
            });
            if (result.found) {
                setReadmeContent(result.readmeContent || "");
                setReadmeFileName(result.readmeFileName || "README.md");
                setReadmeHeadingCount(result.headingCount || 0);
                setReadmeStatus("fetched");
            } else {
                setReadmeStatus("missing");
                setReadmeWarning(
                    result.message ||
                        "No README found at this GitHub URL. Please upload README.md manually."
                );
            }
        } catch (err) {
            setReadmeStatus("missing");
            setReadmeWarning(
                err.message ||
                    "Could not fetch README from GitHub. Please upload README.md manually."
            );
        } finally {
            setFetchingReadme(false);
        }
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
                'Switch Link Type to "File in Repo (.md)" for /blob/ or /tree/ links, or enter the root repository URL.'
            );
            return;
        }

        const finalExactRepoNames = repoNameInput.trim()
            ? parseRepoNameList([...exactRepoNames, ...parseRepoNameList(repoNameInput)])
            : exactRepoNames;

        try {
            await onSubmit({
                experimentNumber: num,
                experimentTitle: title,
                githubUrl: url,
                isRepo: targetType === "repo",
                isFile: targetType === "file",
                exactRepoNames: finalExactRepoNames,
                readmeContent,
                readmeFileName: readmeContent ? readmeFileName || "README.md" : ""
            });

            if (!isEditing) {
                setExperimentNumber("");
                setExperimentTitle("");
                setGithubUrl("");
                setTargetType("repo");
                setExactRepoNames([]);
                setRepoNameInput("");
                handleClearReadme();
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
                                : "Matches this experiment to a dedicated student repository by name or uploaded README analysis."}
                        </span>
                    </div>

                    <div className="form-group span-full">
                        <label htmlFor="expExactRepoNames">
                            <FolderGit2 size={13} className="input-icon" /> Additional Exact Repo Names (optional)
                        </label>
                        <div className="repo-alias-input-row">
                            <input
                                id="expExactRepoNames"
                                type="text"
                                className="form-control"
                                value={repoNameInput}
                                onChange={(e) => setRepoNameInput(e.target.value)}
                                onKeyDown={handleRepoNameKeyDown}
                                placeholder="e.g. 19CS404-DBMS-Exp5, dbms-subqueries (press Enter to add)"
                            />
                            <button
                                type="button"
                                className="btn btn-secondary btn-md"
                                onClick={() => addExactRepoNames()}
                                disabled={!repoNameInput.trim() || exactRepoNames.length >= 20}
                            >
                                <Plus size={14} />
                                <span>Add</span>
                            </button>
                        </div>
                        {exactRepoNames.length > 0 && (
                            <div className="repo-alias-chips" aria-label="Additional exact repository names">
                                {exactRepoNames.map((name, idx) => (
                                    <span key={name} className="repo-alias-chip">
                                        <code>{name}</code>
                                        <button
                                            type="button"
                                            className="repo-alias-remove"
                                            onClick={() =>
                                                setExactRepoNames((prev) => prev.filter((_, i) => i !== idx))
                                            }
                                            aria-label={`Remove ${name}`}
                                            title={`Remove ${name}`}
                                        >
                                            <X size={11} />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}
                        <span className="input-hint">
                            Students matching any of these exact repository names will be auto-matched before README analysis.
                        </span>
                    </div>

                    <div className="form-group span-full">
                        <label htmlFor="expReadmeFile">
                            <FileText size={13} className="input-icon" /> Reference README File (optional — powers README analysis)
                        </label>
                        <div className="readme-upload-row">
                            <input
                                ref={fileInputRef}
                                id="expReadmeFile"
                                type="file"
                                accept=".md,.markdown,.txt,text/markdown,text/plain"
                                onChange={handleReadmeFileChange}
                                className="sr-only"
                            />
                            <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={handleFetchReadmeFromGithub}
                                disabled={fetchingReadme || !githubUrl.trim()}
                            >
                                <RefreshCw size={14} className={fetchingReadme ? "animate-spin" : ""} />
                                <span>{fetchingReadme ? "Fetching..." : "Fetch from GitHub"}</span>
                            </button>

                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => fileInputRef.current?.click()}
                            >
                                <Upload size={14} />
                                <span>{readmeContent ? "Replace README (.md)" : "Upload README (.md)"}</span>
                            </button>

                            {readmeContent ? (
                                <div className="readme-upload-status">
                                    <span className="badge badge-primary">
                                        <FileText size={12} />
                                        <span>{readmeFileName || "README.md"}</span>
                                    </span>
                                    {readmeStatus === "fetched" && (
                                        <span className="badge badge-success">Fetched</span>
                                    )}
                                    <span className="text-muted meta-text-xs tabular-nums">
                                        {readmeContent.length.toLocaleString()} chars
                                        {readmeHeadingCount > 0 ? ` · ${readmeHeadingCount} headings` : ""}
                                    </span>
                                    <button
                                        type="button"
                                        className="btn-icon danger"
                                        onClick={handleClearReadme}
                                        title="Remove uploaded README"
                                        aria-label="Remove uploaded README"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            ) : (
                                <span className="text-muted meta-text-xs">
                                    Auto-fetched on save if available; upload manually if missing.
                                </span>
                            )}
                        </div>
                        {readmeWarning && (
                            <div className="form-error-banner" role="alert" style={{ marginTop: "0.55rem", marginBottom: 0 }}>
                                <AlertCircle size={15} />
                                <span>{readmeWarning}</span>
                            </div>
                        )}
                    </div>
                </div>

                <div className="form-actions-bar">
                    {onCancel && (
                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={onCancel}
                            disabled={isLoading}
                        >
                            Cancel
                        </button>
                    )}
                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={isLoading}
                    >
                        {isEditing ? <Check size={15} /> : <Plus size={15} />}
                        <span>
                            {isLoading
                                ? isEditing
                                    ? "Updating..."
                                    : "Adding..."
                                : isEditing
                                  ? "Update Experiment"
                                  : "Add Experiment"}
                        </span>
                    </button>
                </div>
            </form>
        </div>
    );
}
