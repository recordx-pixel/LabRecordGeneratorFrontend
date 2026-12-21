import React from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

export default function Toast({ type = "success", message, onClose }) {
    if (!message) return null;

    return (
        <div
            className={`toast toast-${type}`}
            role={type === "error" ? "alert" : "status"}
            aria-live="polite"
        >
            <div className="toast-icon" aria-hidden="true">
                {type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            </div>
            <div className="toast-message">{message}</div>
            {onClose && (
                <button
                    type="button"
                    className="toast-close"
                    onClick={onClose}
                    aria-label="Close notification"
                >
                    <X size={14} />
                </button>
            )}
        </div>
    );
}
