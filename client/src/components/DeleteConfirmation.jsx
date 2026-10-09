import React from "react";
import { AlertTriangle, X } from "lucide-react";

export default function DeleteConfirmation({ isOpen, experimentTitle, onConfirm, onCancel, isDeleting }) {
    if (!isOpen) return null;

    return (
        <div className="modal-backdrop" onClick={onCancel}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div className="danger-icon">
                        <AlertTriangle size={20} />
                    </div>
                    <h3>Delete Experiment?</h3>
                    <button className="modal-close" onClick={onCancel}>
                        <X size={16} />
                    </button>
                </div>

                <div className="modal-body">
                    <p>Are you sure you want to delete:</p>
                    <div className="target-item-name">{experimentTitle}</div>
                    <p className="subtext">This action cannot be undone.</p>
                </div>

                <div className="modal-footer">
                    <button className="btn btn-secondary" onClick={onCancel} disabled={isDeleting}>
                        Cancel
                    </button>
                    <button className="btn btn-danger" onClick={onConfirm} disabled={isDeleting}>
                        {isDeleting ? "Deleting..." : "Delete"}
                    </button>
                </div>
            </div>
        </div>
    );
}
