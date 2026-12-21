import React, { useEffect, useState } from "react";
import { Plus, Check, X, AlertCircle } from "lucide-react";

export default function SubjectFormModal({
    isOpen,
    onClose,
    onSubmit,
    initialData = null,
    isLoading = false
}) {
    const [subjectCode, setSubjectCode] = useState("");
    const [subjectName, setSubjectName] = useState("");
    const [error, setError] = useState("");

    const isEditing = Boolean(initialData && initialData._id);

    useEffect(() => {
        if (isOpen) {
            setSubjectCode(initialData?.subjectCode || "");
            setSubjectName(initialData?.subjectName || "");
            setError("");
        }
    }, [isOpen, initialData]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape" && !isLoading) {
                onClose();
            }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [isOpen, isLoading, onClose]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const code = subjectCode.trim();
        const name = subjectName.trim();

        if (!code || !name) {
            setError("Both subject code and subject name are required.");
            return;
        }

        try {
            await onSubmit({ subjectCode: code, subjectName: name });
            setSubjectCode("");
            setSubjectName("");
            onClose();
        } catch (err) {
            setError(err.message || (isEditing ? "Failed to update subject." : "Failed to add subject."));
        }
    };

    return (
        <div
            className="modal-backdrop"
            onClick={isLoading ? undefined : onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="subject-modal-title"
        >
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 id="subject-modal-title">{isEditing ? "Edit Subject" : "Add Subject"}</h3>
                    <button
                        type="button"
                        className="modal-close"
                        onClick={onClose}
                        disabled={isLoading}
                        aria-label="Close subject dialog"
                    >
                        <X size={16} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} noValidate>
                    <div className="modal-body">
                        {error && (
                            <div className="form-error" role="alert">
                                <AlertCircle size={15} />
                                <span>{error}</span>
                            </div>
                        )}

                        <div className="form-group">
                            <label htmlFor="subjectCode">Subject Code</label>
                            <input
                                id="subjectCode"
                                type="text"
                                className="form-control"
                                value={subjectCode}
                                onChange={(e) => {
                                    setSubjectCode(e.target.value);
                                    if (error) setError("");
                                }}
                                placeholder="e.g. 19CS404"
                                autoFocus
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="subjectName">Subject Name</label>
                            <input
                                id="subjectName"
                                type="text"
                                className="form-control"
                                value={subjectName}
                                onChange={(e) => {
                                    setSubjectName(e.target.value);
                                    if (error) setError("");
                                }}
                                placeholder="e.g. Database Management System"
                                required
                            />
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={onClose}
                            disabled={isLoading}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={isLoading}>
                            {isEditing ? <Check size={15} /> : <Plus size={15} />}
                            <span>
                                {isLoading
                                    ? isEditing
                                        ? "Saving..."
                                        : "Adding..."
                                    : isEditing
                                      ? "Save Changes"
                                      : "Add Subject"}
                            </span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
