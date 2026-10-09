import React, { useState } from "react";
import { Plus, X } from "lucide-react";

export default function SubjectFormModal({ isOpen, onClose, onSubmit, isLoading }) {
    const [subjectCode, setSubjectCode] = useState("");
    const [subjectName, setSubjectName] = useState("");
    const [error, setError] = useState("");

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        if (!subjectCode.trim() || !subjectName.trim()) {
            setError("Please fill out all fields.");
            return;
        }

        try {
            await onSubmit({ subjectCode: subjectCode.trim(), subjectName: subjectName.trim() });
            setSubjectCode("");
            setSubjectName("");
            onClose();
        } catch (err) {
            setError(err.message || "Failed to add subject");
        }
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h3>Add Subject</h3>
                    <button className="modal-close" onClick={onClose}>
                        <X size={16} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="modal-body">
                        {error && <div className="form-error">{error}</div>}

                        <div className="form-group">
                            <label htmlFor="subjectCode">Subject Code</label>
                            <input
                                id="subjectCode"
                                type="text"
                                className="form-control"
                                value={subjectCode}
                                onChange={(e) => setSubjectCode(e.target.value)}
                                placeholder="19CS404"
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
                                onChange={(e) => setSubjectName(e.target.value)}
                                placeholder="Database Management System"
                                required
                            />
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isLoading}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary" disabled={isLoading}>
                            <Plus size={16} />
                            <span>{isLoading ? "Adding..." : "Add Subject"}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
