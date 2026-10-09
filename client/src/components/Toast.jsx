import React from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

export default function Toast({ type = "success", message, onClose }) {
    if (!message) return null;

    return (
        <div className={`toast toast-${type}`}>
            <div className="toast-icon">
                {type === "success" ? (
                    <CheckCircle2 size={18} />
                ) : (
                    <AlertCircle size={18} />
                )}
            </div>
            <div className="toast-message">{message}</div>
            {onClose && (
                <button className="toast-close" onClick={onClose} aria-label="Close notification">
                    <X size={14} />
                </button>
            )}
        </div>
    );
}
