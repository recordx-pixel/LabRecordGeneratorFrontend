import React, { useEffect, useMemo, useState } from "react";
import {
    Search,
    X,
    GitFork,
    ExternalLink,
    Check,
    RefreshCw,
    FolderGit2
} from "lucide-react";

function scoreRepoMatch(repo, experiment) {
    if (!experiment) return 0;
    const repoName = (repo.name || "").toLowerCase();
    const expected = (experiment.repositoryName || "").toLowerCase();
    const titleWords = (experiment.experimentTitle || "")
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3);

    let score = 0;
    if (expected && repoName === expected) score += 100;
    else if (expected && (repoName.includes(expected) || expected.includes(repoName))) score += 40;

    for (const word of titleWords) {
        if (repoName.includes(word)) score += 10;
    }
    if (experiment.experimentNumber && repoName.includes(String(experiment.experimentNumber))) {
        score += 5;
    }
    return score;
}

export default function RepositoryPickerModal({
    isOpen,
    onClose,
    repositories = [],
    experiment = null,
    onSelect,
    onRefresh,
    isLoading = false,
    githubUsername = ""
}) {
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [isOpen, onClose]);

    const rankedRepositories = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = (repositories || []).filter((repo) => {
            if (!q) return true;
            return (
                (repo.name || "").toLowerCase().includes(q) ||
                (repo.fullName || "").toLowerCase().includes(q) ||
                (repo.ownerUsername || "").toLowerCase().includes(q) ||
                (repo.description || "").toLowerCase().includes(q) ||
                (repo.language || "").toLowerCase().includes(q)
            );
        });

        return filtered
            .map((repo) => ({ repo, score: scoreRepoMatch(repo, experiment) }))
            .sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                return (a.repo.name || "").localeCompare(b.repo.name || "");
            });
    }, [repositories, searchQuery, experiment]);

    if (!isOpen) return null;

    const currentUrl = (experiment?.githubUrl || "").trim().toLowerCase();

    const handleChoose = (repo) => {
        onSelect(repo);
        setSearchQuery("");
        onClose();
    };

    const handleClose = () => {
        setSearchQuery("");
        onClose();
    };

    return (
        <div
            className="modal-backdrop"
            onClick={handleClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="repo-picker-title"
        >
            <div
                className="modal-content repo-picker-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="modal-header">
                    <div className="modal-header-title">
                        <div className="pdf-icon-badge" aria-hidden="true">
                            <FolderGit2 size={17} />
                        </div>
                        <div>
                            <h3 id="repo-picker-title">Select GitHub Repository</h3>
                            {experiment && (
                                <p className="repo-picker-subtitle">
                                    Ex. {experiment.experimentNumber || "—"}: {experiment.experimentTitle || "Experiment"}
                                </p>
                            )}
                        </div>
                    </div>
                    <button
                        type="button"
                        className="modal-close"
                        onClick={handleClose}
                        aria-label="Close repository picker"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="repo-picker-toolbar">
                    <div className="search-input-wrap" style={{ maxWidth: "none" }}>
                        <Search size={14} className="search-icon" aria-hidden="true" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search public repositories by name, description, or language..."
                            aria-label="Search repositories"
                            autoFocus
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                className="search-clear-btn"
                                onClick={() => setSearchQuery("")}
                                aria-label="Clear search"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    {onRefresh && (
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={onRefresh}
                            disabled={isLoading}
                            title="Refresh public repositories from GitHub"
                        >
                            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
                            <span>Refresh</span>
                        </button>
                    )}
                </div>

                {experiment?.repositoryName && (
                    <div className="repo-picker-expected">
                        Expected name: <code>{experiment.repositoryName}</code>
                    </div>
                )}

                <div className="repo-picker-list" role="listbox" aria-label="Public GitHub repositories">
                    {isLoading && repositories.length === 0 ? (
                        <div className="select-empty-msg">
                            Loading public repositories{githubUsername ? ` for @${githubUsername}` : ""}...
                        </div>
                    ) : repositories.length === 0 ? (
                        <div className="select-empty-msg">
                            No public repositories found
                            {githubUsername ? ` for @${githubUsername}` : ""}. You can paste a URL manually or refresh.
                        </div>
                    ) : rankedRepositories.length === 0 ? (
                        <div className="select-empty-msg">
                            No repositories match &ldquo;{searchQuery}&rdquo;.
                        </div>
                    ) : (
                        rankedRepositories.map(({ repo, score }) => {
                            const isCurrent =
                                currentUrl && (repo.htmlUrl || "").trim().toLowerCase() === currentUrl;
                            const isSuggested = score >= 10 && !isCurrent;

                            return (
                                <div
                                    key={repo.htmlUrl || repo.name}
                                    className={`repo-picker-item ${isCurrent ? "selected" : ""}`}
                                    role="option"
                                    aria-selected={isCurrent}
                                    tabIndex={0}
                                    onClick={() => handleChoose(repo)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            handleChoose(repo);
                                        }
                                    }}
                                >
                                    <div className="repo-picker-item-main">
                                        <div className="repo-picker-item-title">
                                            <GitFork size={13} className="text-muted" />
                                            <span className="repo-picker-name">{repo.name}</span>
                                            {repo.ownerUsername && (
                                                <span className="badge-code">@{repo.ownerUsername}</span>
                                            )}
                                            {isCurrent && (
                                                <span className="badge badge-primary">
                                                    <Check size={11} /> Selected
                                                </span>
                                            )}
                                            {isSuggested && (
                                                <span className="badge badge-neutral">Suggested</span>
                                            )}
                                            {repo.language && (
                                                <span className="repo-picker-lang">{repo.language}</span>
                                            )}
                                        </div>
                                        {repo.description && (
                                            <p className="repo-picker-desc">{repo.description}</p>
                                        )}
                                    </div>

                                    <a
                                        href={repo.htmlUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn-icon primary"
                                        title={`Open ${repo.name} on GitHub`}
                                        aria-label={`Open ${repo.name} on GitHub`}
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <ExternalLink size={14} />
                                    </a>
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="modal-footer" style={{ justifyContent: "space-between", alignItems: "center" }}>
                    <span className="text-muted tabular-nums" style={{ fontSize: "var(--text-xs)" }}>
                        {rankedRepositories.length} of {repositories.length} public repositories
                    </span>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleClose}>
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}
