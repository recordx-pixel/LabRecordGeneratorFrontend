import React, { useEffect, useState } from "react";
import { Plus, Check, X, FolderGit2, FileText } from "lucide-react";

function detectFileUrl(url) {
    return /^https?:\/\/(www\.)?github\.com\/[^/]+\/[^/]+\/(blob|tree)\/[^/]+/i.test(
        String(url || "").trim()
    );
}

export default function ExperimentFormModal({
    isOpen,
    onClose,
    onSubmit,
    initialData = null,
    isLoading = false
}) {
    const [experimentNumber, setExperimentNumber] = useState("");
    const [experimentTitle, setExperimentTitle] = useState("");
    const [githubUrl, setGithubUrl] = useState("");
    const [targetType, setTargetType] = useState("repo"); // "repo" | "file"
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
        } else {
            setExperimentNumber("");
            setExperimentTitle("");
            setGithubUrl("");
            setTargetType("repo");
        }
        setError("");
    }, [initialData, isOpen]);

    if (!isOpen) return null;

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
                "Switch Link Type to \"File in Repo (.md)\" for /blob/ or /tree/ URLs, or enter a repository root URL."
            );
            return;
        }

        try {
            await onSubmit({
                experimentNumber: Number(experimentNumber),
                experimentTitle: experimentTitle.trim(),
                githubUrl: url,
                isRepo: targetType === "repo",
                isFile: targetType === "file"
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
