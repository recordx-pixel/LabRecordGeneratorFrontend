import React from "react";
import { FolderOpen, Plus } from "lucide-react";

export default function EmptyState({ icon: Icon = FolderOpen, title, description, actionLabel, onAction }) {
    return (
        <div className="empty-state">
            <div className="empty-state-icon">
                <Icon size={40} />
            </div>
            <h3 className="empty-state-title">{title}</h3>
            <p className="empty-state-description">{description}</p>
            {actionLabel && onAction && (
                <button className="btn btn-primary btn-md" onClick={onAction}>
                    <Plus size={16} />
                    <span>{actionLabel}</span>
                </button>
            )}
        </div>
    );
}
