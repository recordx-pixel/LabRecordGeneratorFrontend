import React from "react";
import { ExternalLink, Edit2, Trash2, GitFork, FolderGit } from "lucide-react";

export default function ExperimentCard({ experiment, onEdit, onDelete }) {
    const formattedNumber = String(experiment.experimentNumber).padStart(2, "0");

    return (
        <div className="experiment-card">
            <div className="experiment-card-header">
                <span className="exp-number-badge">#{formattedNumber}</span>
                <h4 className="exp-title">{experiment.experimentTitle}</h4>
            </div>

            <div className="experiment-repo-box">
                <div className="repo-label">
                    <FolderGit size={14} />
                    <span>GitHub Repository</span>
                </div>
                <div className="repo-name">
                    <GitFork size={14} className="repo-icon" />
                    <span>{experiment.repositoryName || "Repository configured"}</span>
                </div>
                {experiment.githubUrl && (
                    <div className="repo-url-truncated" title={experiment.githubUrl}>
                        {experiment.githubUrl}
                    </div>
                )}
            </div>

            <div className="experiment-card-actions">
                {experiment.githubUrl ? (
                    <a
                        href={experiment.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline btn-xs"
                    >
                        <ExternalLink size={14} />
                        <span>Open GitHub</span>
                    </a>
                ) : (
                    <div></div>
                )}

                <div className="action-buttons-group">
                    <button
                        className="btn btn-ghost btn-xs text-edit"
                        onClick={() => onEdit(experiment)}
                        title="Edit Experiment"
                    >
                        <Edit2 size={14} />
                        <span>Edit</span>
                    </button>
                    <button
                        className="btn btn-ghost btn-xs text-danger"
                        onClick={() => onDelete(experiment)}
                        title="Delete Experiment"
                    >
                        <Trash2 size={14} />
                        <span>Delete</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
