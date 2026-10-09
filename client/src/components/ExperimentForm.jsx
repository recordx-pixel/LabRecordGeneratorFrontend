import React, { useEffect, useState } from "react";
import { Plus, Check, X } from "lucide-react";

export default function ExperimentForm({
    editingExperiment,
    onSubmit,
    onCancel,
    isLoading
}) {
    const [experimentNumber, setExperimentNumber] = useState("");
    const [experimentTitle, setExperimentTitle] = useState("");
    const [githubUrl, setGithubUrl] = useState("");
    const [error, setError] = useState("");

    const isEditing = Boolean(editingExperiment && editingExperiment._id);

    useEffect(() => {
        if (editingExperiment) {
            setExperimentNumber(editingExperiment.experimentNumber ?? "");
            setExperimentTitle(editingExperiment.experimentTitle ?? "");
            setGithubUrl(editingExperiment.githubUrl ?? "");
        } else {
            setExperimentNumber("");
            setExperimentTitle("");
            setGithubUrl("");
        }
        setError("");
    }, [editingExperiment]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!experimentNumber || !experimentTitle.trim() || !githubUrl.trim()) {
            setError("All fields are required.");
            return;
        }

        try {
            await onSubmit({
                experimentNumber: Number(experimentNumber),
                experimentTitle: experimentTitle.trim(),
                githubUrl: githubUrl.trim()
            });

            if (!isEditing) {
                setExperimentNumber("");
                setExperimentTitle("");
                setGithubUrl("");
            }
        } catch (err) {
            setError(err.message || "Failed to save experiment");
        }
    };

    return (
        <div className="experiment-form-card">
            <div className="form-card-header">
                <h4>{isEditing ? "Edit Experiment" : "Add Experiment"}</h4>
                {onCancel && (
                    <button className="btn-icon-close" onClick={onCancel} title="Close Form">
                        <X size={16} />
                    </button>
                )}
            </div>

            <form onSubmit={handleSubmit} className="experiment-form">
                {error && <div className="form-error">{error}</div>}

                <div className="form-grid">
                    <div className="form-group">
                        <label htmlFor="expNum">Experiment Number</label>
                        <input
                            id="expNum"
                            type="number"
                            min="1"
                            className="form-control"
                            value={experimentNumber}
                            onChange={(e) => setExperimentNumber(e.target.value)}
                            placeholder="01"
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
                            onChange={(e) => setExperimentTitle(e.target.value)}
                            placeholder="ER Diagram"
                            required
                        />
                    </div>

                    <div className="form-group span-full">
                        <label htmlFor="expUrl">GitHub Repository URL</label>
                        <input
                            id="expUrl"
                            type="url"
                            className="form-control"
                            value={githubUrl}
                            onChange={(e) => setGithubUrl(e.target.value)}
                            placeholder="https://github.com/username/repository-name"
                            required
                        />
                    </div>
                </div>

                <div className="form-actions">
                    <button type="submit" className="btn btn-primary" disabled={isLoading}>
                        {isEditing ? <Check size={16} /> : <Plus size={16} />}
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
                    {onCancel && (
                        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={isLoading}>
                            Cancel
                        </button>
                    )}
                </div>
            </form>
        </div>
    );
}
