import React, { useEffect, useRef, useState } from "react";
import { Plus, Check, X, FolderGit2, FileText, Upload, Trash2, RefreshCw } from "lucide-react";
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

const MAX_README_FILE_BYTES = 512 * 1024;

export default function ExperimentFormModal({
    isOpen,
    onClose,
    onSubmit,
    initialData = null,
    isLoading = false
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
    const [readmeWarning, setReadmeWarning] = useState("");
    const [fetchingReadme, setFetchingReadme] = useState(false);
    const [error, setError] = useState("");

    const isEditMode = Boolean(initialData && initialData._id);

    useEffect(() => {
        if (initialData) {
            setExperimentNumber(initialData.experimentNumber ?? "");
            setExperimentTitle(initialData.experimentTitle ?? "");
            setGithubUrl(initialData.githubUrl ?? "");
            const inferredFile =
                typeof initialData.isFile === "boolean"
                    ? initialData.isFile
                    : detectFileUrl(initialData.githubUrl);
            setTargetType(inferredFile ? "file" : "repo");
            setExactRepoNames(parseRepoNameList(initialData.exactRepoNames || []));
            setReadmeContent(initialData.readmeContent || "");
            setReadmeFileName(initialData.readmeFileName || "");
        } else {
            setExperimentNumber("");
            setExperimentTitle("");
            setGithubUrl("");
            setTargetType("repo");
            setExactRepoNames([]);
            setReadmeContent("");
            setReadmeFileName("");
        }
        setRepoNameInput("");
        setReadmeWarning("");
        setError("");
    }, [initialData, isOpen]);

    if (!isOpen) return null;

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
            setRepoNameInput("");
        setReadmeWarning("");
        } catch {
            setError("Unable to read the selected README file.");
        } finally {
            e.target.value = "";
        }
    };

    const handleFetchReadme = async () => {
        const url = githubUrl.trim();
        if (!url || !/^https?:\/\//i.test(url)) {
            setError("Enter a valid GitHub URL first.");
            return;
        }
        setError("");
        setRepoNameInput("");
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
            } else {
                setReadmeWarning(
                    result.message ||
                        "No README found at this GitHub URL. Please upload README.md manually."
                );
            }
        } catch (err) {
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

        const url = githubUrl.trim();
        if (!experimentNumber || !experimentTitle.trim() || !url) {
            setError("All fields are required.");
            return;
        }
        const urlIsFile = detectFileUrl(url);
        if (targetType === "file" && !urlIsFile) {
            setError(
                "File type requires a GitHub /blob/ or /tree/ URL (e.g. https://github.com/owner/repo/blob/main/exp-01.md)."
            );
            return;
        }
        if (targetType === "repo" && urlIsFile) {
            setError(
                'Switch Link Type to "File in Repo (.md)" for /blob/ or /tree/ URLs, or enter a repository root URL.'
            );
            return;
        }

        const finalExactRepoNames = repoNameInput.trim()
            ? parseRepoNameList([...exactRepoNames, ...parseRepoNameList(repoNameInput)])
            : exactRepoNames;

        try {
            await onSubmit({
                experimentNumber: Number(experimentNumber),
                experimentTitle: experimentTitle.trim(),
                githubUrl: url,
                isRepo: targetType === "repo",
                isFile: targetType === "file",
                exactRepoNames: finalExactRepoNames,
                readmeContent,
                readmeFileName: readmeContent ? readmeFileName || "README.md" : ""
            });
            onClose();
        } catch (err) {
            setError(err.message || "Operation failed");
        }
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h3>{isEditMode ? "Edit Experiment" : "Add Experiment"}</h3>
                    <button className="modal-close" onClick={onClose}>
                        <X size={16} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="modal-body">
                        {error && <div className="form-error">{error}</div>}

                        <div className="form-group">
                            <label htmlFor="expNumber">Experiment Number</label>
                            <input
                                id="expNumber"
                                type="number"
                                min="1"
                                className="form-control"
                                value={experimentNumber}
                                onChange={(e) => setExperimentNumber(e.target.value)}
                                placeholder="1"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="expTitle">Experiment Title</label>
                            <input
                                id="expTitle"
                                type="text"
                                className="form-control"
                                value={experimentTitle}
                                onChange={(e) => setExperimentTitle(e.target.value)}
                                placeholder="ER Diagram"
                                required
                            />
                        </div>

                        <div className="form-group">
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

                        <div className="form-group">
                            <label htmlFor="expGithub">
                                {targetType === "file"
                                    ? "GitHub File URL (.md)"
                                    : "GitHub Repository URL"}
                            </label>
                            <input
                                id="expGithub"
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
                                        ? "https://github.com/example/19CS404-DBMS-Lab/blob/main/Exp1/README.md"
                                        : "https://github.com/example/19CS404-DBMS-ER-Diagram"
                                }
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="modalExactRepoNames">Additional Exact Repo Names (optional)</label>
                            <div className="repo-alias-input-row">
                                <input
                                    id="modalExactRepoNames"
                                    type="text"
                                    className="form-control"
                                    value={repoNameInput}
                                    onChange={(e) => setRepoNameInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === ",") {
                                            e.preventDefault();
                                            if (repoNameInput.trim()) {
                                                setExactRepoNames((prev) =>
                                                    parseRepoNameList([...prev, ...parseRepoNameList(repoNameInput)])
                                                );
                                                setRepoNameInput("");
                                            }
                                        }
                                    }}
                                    placeholder="dbms-exp1, exp-01-er-diagram"
                                />
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => {
                                        setExactRepoNames((prev) =>
                                            parseRepoNameList([...prev, ...parseRepoNameList(repoNameInput)])
                                        );
                                        setRepoNameInput("");
                                    }}
                                    disabled={!repoNameInput.trim() || exactRepoNames.length >= 20}
                                >
                                    <Plus size={14} />
                                </button>
                            </div>
                            {exactRepoNames.length > 0 && (
                                <div className="repo-alias-chips">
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
                                            >
                                                <X size={11} />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="modalExpReadme">Reference README File (optional)</label>
                            <div className="readme-upload-row">
                                <input
                                    ref={fileInputRef}
                                    id="modalExpReadme"
                                    type="file"
                                    accept=".md,.markdown,.txt,text/markdown,text/plain"
                                    onChange={handleReadmeFileChange}
                                    className="sr-only"
                                />
                                <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={handleFetchReadme}
                                    disabled={fetchingReadme || !githubUrl.trim()}
                                >
                                    <RefreshCw size={14} className={fetchingReadme ? "animate-spin" : ""} />
                                    <span>{fetchingReadme ? "Fetching..." : "Fetch"}</span>
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <Upload size={14} />
                                    <span>{readmeContent ? "Replace .md" : "Upload README.md"}</span>
                                </button>
                                {readmeContent && (
                                    <div className="readme-upload-status">
                                        <span className="badge badge-primary">
                                            <FileText size={12} />
                                            <span>{readmeFileName || "README.md"}</span>
                                        </span>
                                        <button
                                            type="button"
                                            className="btn-icon danger"
                                            onClick={() => {
                                                setReadmeContent("");
                                                setReadmeFileName("");
                                                setRepoNameInput("");
        setReadmeWarning("");
                                                if (fileInputRef.current) fileInputRef.current.value = "";
                                            }}
                                            aria-label="Remove uploaded README"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                )}
                            </div>
                            {readmeWarning && (
                                <div className="form-error" style={{ marginTop: "0.45rem", marginBottom: 0 }}>
                                    {readmeWarning}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isLoading}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={isLoading}>
                            {isEditMode ? <Check size={16} /> : <Plus size={16} />}
                            <span>
                                {isLoading
                                    ? isEditMode
                                        ? "Updating..."
                                        : "Adding..."
                                    : isEditMode
                                    ? "Update Experiment"
                                    : "Add Experiment"}
                            </span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
