import React, { useEffect, useState } from "react";
import { Plus, Check, X } from "lucide-react";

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
    const [error, setError] = useState("");

    const isEditMode = Boolean(initialData && initialData._id);

    useEffect(() => {
        if (initialData) {
            setExperimentNumber(initialData.experimentNumber ?? "");
            setExperimentTitle(initialData.experimentTitle ?? "");
            setGithubUrl(initialData.githubUrl ?? "");
        } else {
            setExperimentNumber("");
            setExperimentTitle("");
            setGithubUrl("");
        }
        setError("");
    }, [initialData, isOpen]);

    if (!isOpen) return null;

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
                            <label htmlFor="expGithub">GitHub Repository URL</label>
                            <input
                                id="expGithub"
                                type="url"
                                className="form-control"
                                value={githubUrl}
                                onChange={(e) => setGithubUrl(e.target.value)}
                                placeholder="https://github.com/example/19CS404-DBMS-ER-Diagram"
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
