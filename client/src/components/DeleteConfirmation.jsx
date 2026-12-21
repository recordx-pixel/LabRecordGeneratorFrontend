import React, { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

export default function DeleteConfirmation({
    isOpen,
    title = "Delete Experiment",
    itemName,
    experimentTitle,
    description = "This action cannot be undone.",
    confirmLabel = "Delete",
    onConfirm,
    onCancel,
    isDeleting = false
}) {
    const displayName = itemName ?? experimentTitle ?? "";

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape" && !isDeleting) {
                onCancel();
            }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [isOpen, isDeleting, onCancel]);

    if (!isOpen) return null;

    return (
        <div
            className="modal-backdrop"
            onClick={isDeleting ? undefined : onCancel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
        >
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div className="modal-header-title">
                        <div className="danger-icon" aria-hidden="true">
                            <AlertTriangle size={16} />
                        </div>
                        <h3 id="delete-modal-title">{title}</h3>
                    </div>
                    <button
                        type="button"
                        className="modal-close"
                        onClick={onCancel}
                        disabled={isDeleting}
                        aria-label="Close confirmation dialog"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="modal-body">
                    <p>Are you sure you want to permanently remove:</p>
                    {displayName && <div className="target-item-name">{displayName}</div>}
                    <p className="subtext">{description}</p>
                </div>

                <div className="modal-footer">
                    <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={onCancel}
                        disabled={isDeleting}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={onConfirm}
                        disabled={isDeleting}
                    >
                        {isDeleting ? "Deleting..." : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
