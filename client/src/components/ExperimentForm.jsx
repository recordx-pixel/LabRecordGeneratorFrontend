import React, { useEffect, useState } from "react";
import { Plus, Check, X, AlertCircle } from "lucide-react";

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
            setError("Please enter a valid GitHub repository URL starting with https://.");
            return;
        }

        try {
            await onSubmit({
                experimentNumber: num,
                experimentTitle: title,
                githubUrl: url
            });

            if (!isEditing) {
                setExperimentNumber("");
                setExperimentTitle("");
                setGithubUrl("");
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
                    <div className="form-error" role="alert" style={{ marginBottom: "1rem" }}>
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
                        <label htmlFor="expUrl">GitHub Repository URL</label>
                        <input
                            id="expUrl"
                            type="url"
                            className="form-control"
                            value={githubUrl}
                            onChange={(e) => {
                                setGithubUrl(e.target.value);
                                if (error) setError("");
                            }}
                            placeholder="https://github.com/organization/repository-name"
                            required
                        />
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
