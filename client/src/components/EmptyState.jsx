import React from "react";
import { FolderOpen, Plus } from "lucide-react";

export default function EmptyState({
    icon: Icon = FolderOpen,
    title,
    description,
    actionLabel,
    onAction
}) {
    return (
        <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
                <Icon size={22} />
            </div>
            <h3 className="empty-state-title">{title}</h3>
            {description && <p className="empty-state-description">{description}</p>}
            {actionLabel && onAction && (
                <button type="button" className="btn btn-primary btn-sm" onClick={onAction}>
                    <Plus size={15} />
                    <span>{actionLabel}</span>
                </button>
            )}
        </div>
    );
}
