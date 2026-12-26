import React, { useMemo, useState } from "react";
import {
    Search,
    X,
    GitFork,
    ExternalLink,
    Check,
    RefreshCw,
    FolderGit2,
    FileText,
    ArrowLeft
} from "lucide-react";
import { getGitHubRepositoryFiles } from "../services/api";
import useDialogFocus from "../utils/useDialogFocus";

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

function scoreFileMatch(file, experiment) {
    if (!experiment) return 0;
    const pathLower = (file.path || "").toLowerCase();
    const expectedPath = (experiment.filePath || "").toLowerCase();
    const titleWords = (experiment.experimentTitle || "")
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3);

    let score = 0;
    if (expectedPath && pathLower === expectedPath) score += 100;
    else if (expectedPath) {
        const expectedDir = expectedPath.includes("/")
            ? expectedPath.slice(0, expectedPath.lastIndexOf("/"))
            : "";
        if (expectedDir && pathLower.startsWith(`${expectedDir}/`)) score += 50;
    }

    for (const word of titleWords) {
        if (pathLower.includes(word)) score += 10;
    }
    if (experiment.experimentNumber) {
        const num = Number(experiment.experimentNumber);
        const re = new RegExp(`(?:^|[^a-z0-9])(?:exp(?:eriment)?|ex|lab)?[\\s._-]*0*${num}(?=$|[^a-z0-9])`, "i");
        if (re.test(pathLower)) score += 8;
    }
    return score;
}

function getOwnerFromRepo(repo, fallbackUsername) {
    if (repo?.ownerUsername) return repo.ownerUsername;
    if (repo?.fullName && repo.fullName.includes("/")) return repo.fullName.split("/")[0];
    return fallbackUsername || "";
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
    const [browsingRepo, setBrowsingRepo] = useState(null);
    const [repoFiles, setRepoFiles] = useState([]);
    const [filesLoading, setFilesLoading] = useState(false);
    const [filesError, setFilesError] = useState("");
    const [fileSearchQuery, setFileSearchQuery] = useState("");

    const resetAndClose = () => {
        setSearchQuery("");
        setBrowsingRepo(null);
        setRepoFiles([]);
        setFilesError("");
        setFileSearchQuery("");
        onClose();
    };

    const dialogRef = useDialogFocus(isOpen, resetAndClose);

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

    const rankedFiles = useMemo(() => {
        const q = fileSearchQuery.trim().toLowerCase();
        const filtered = (repoFiles || []).filter((file) => {
            if (!q) return true;
            return (
                (file.path || "").toLowerCase().includes(q) ||
                (file.fileName || "").toLowerCase().includes(q)
            );
        });

        return filtered
            .map((file) => ({ file, score: scoreFileMatch(file, experiment) }))
            .sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                return (a.file.path || "").localeCompare(b.file.path || "");
            });
    }, [repoFiles, fileSearchQuery, experiment]);

    if (!isOpen) return null;

    const currentUrl = (experiment?.githubUrl || "").trim().toLowerCase();
    const isFileExperiment = Boolean(experiment?.isFile);

    const openRepoFiles = async (repo, forceRefresh = false) => {
        const owner = getOwnerFromRepo(repo, githubUsername);
        setBrowsingRepo(repo);
        setFilesError("");
        setFileSearchQuery("");
        setFilesLoading(true);
        try {
            const data = await getGitHubRepositoryFiles(owner, repo.name, {
                branch: repo.defaultBranch || "main",
                forceRefresh
            });
            setRepoFiles(Array.isArray(data.files) ? data.files : []);
        } catch (err) {
            setRepoFiles([]);
            setFilesError(err.message || "Unable to load markdown files from this repository.");
        } finally {
            setFilesLoading(false);
        }
    };

    const handleChooseRepo = (repo) => {
        onSelect({
            ...repo,
            isRepo: true,
            isFile: false,
            filePath: ""
        });
        resetAndClose();
    };

    const handleChooseFile = (file) => {
        if (!browsingRepo) return;
        onSelect({
            name: browsingRepo.name,
            fullName: browsingRepo.fullName,
            ownerUsername: getOwnerFromRepo(browsingRepo, githubUsername),
            htmlUrl: file.htmlUrl,
            isRepo: false,
            isFile: true,
            filePath: file.path
        });
        resetAndClose();
    };

    const handleRepoRowClick = (repo) => {
        if (isFileExperiment) {
            openRepoFiles(repo);
        } else {
            handleChooseRepo(repo);
        }
    };

    return (
        <div
            className="modal-backdrop"
            onClick={resetAndClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="repo-picker-title"
        >
            <div
                ref={dialogRef}
                tabIndex={-1}
                className="modal-content repo-picker-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="modal-header">
                    <div className="modal-header-title">
                        <div className="pdf-icon-badge" aria-hidden="true">
                            {browsingRepo ? <FileText size={17} /> : <FolderGit2 size={17} />}
                        </div>
                        <div>
                            <h3 id="repo-picker-title">
                                {browsingRepo
                                    ? `Select .md File in ${browsingRepo.name}`
                                    : isFileExperiment
                                      ? "Select Repository or .md File"
                                      : "Select GitHub Repository"}
                            </h3>
                            {experiment && (
                                <p className="repo-picker-subtitle">
                                    Ex. {experiment.experimentNumber || "—"}: {experiment.experimentTitle || "Experiment"}
                                    {isFileExperiment ? " · File link" : ""}
                                </p>
                            )}
                        </div>
                    </div>
                    <button
                        type="button"
                        className="modal-close"
                        onClick={resetAndClose}
                        aria-label="Close repository picker"
                    >
                        <X size={16} />
                    </button>
                </div>

                {browsingRepo ? (
                    <>
                        <div className="repo-picker-back-bar">
                            <button
                                type="button"
                                className="btn btn-ghost btn-xs"
                                onClick={() => {
                                    setBrowsingRepo(null);
                                    setRepoFiles([]);
                                    setFilesError("");
                                    setFileSearchQuery("");
                                }}
                            >
                                <ArrowLeft size={13} />
                                <span>Back to repositories</span>
                            </button>

                            <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                onClick={() => handleChooseRepo(browsingRepo)}
                            >
                                <GitFork size={12} />
                                <span>Use repo root instead</span>
                            </button>
                        </div>

                        <div className="repo-picker-toolbar">
                            <div className="search-input-wrap search-input-full">
                                <Search size={14} className="search-icon" aria-hidden="true" />
                                <input
                                    type="text"
                                    value={fileSearchQuery}
                                    onChange={(e) => setFileSearchQuery(e.target.value)}
                                    placeholder="Search .md files by folder or filename..."
                                    aria-label="Search markdown files"
                                    data-autofocus
                                />
                                {fileSearchQuery && (
                                    <button
                                        type="button"
                                        className="search-clear-btn"
                                        onClick={() => setFileSearchQuery("")}
                                        aria-label="Clear file search"
                                    >
                                        <X size={13} />
                                    </button>
                                )}
                            </div>
                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => openRepoFiles(browsingRepo, true)}
                                disabled={filesLoading}
                                title="Refresh .md files from GitHub"
                            >
                                <RefreshCw size={14} className={filesLoading ? "animate-spin" : ""} />
                                <span>Refresh</span>
                            </button>
                        </div>

                        {experiment?.filePath && (
                            <div className="repo-picker-expected">
                                Expected file: <code>{experiment.filePath}</code>
                            </div>
                        )}

                        <div className="repo-picker-list" role="listbox" aria-label="Markdown files in repository">
                            {filesLoading ? (
                                <div className="select-empty-msg">
                                    Loading .md files in {browsingRepo.name}...
                                </div>
                            ) : filesError ? (
                                <div className="select-empty-msg">{filesError}</div>
                            ) : repoFiles.length === 0 ? (
                                <div className="select-empty-msg">
                                    No .md files found in {browsingRepo.name}. You can go back or use the repo root.
                                </div>
                            ) : rankedFiles.length === 0 ? (
                                <div className="select-empty-msg">
                                    No .md files match &ldquo;{fileSearchQuery}&rdquo;.
                                </div>
                            ) : (
                                rankedFiles.map(({ file, score }) => {
                                    const isCurrent =
                                        currentUrl &&
                                        (file.htmlUrl || "").trim().toLowerCase() === currentUrl;
                                    const isSuggested = score >= 10 && !isCurrent;

                                    return (
                                        <div
                                            key={file.htmlUrl}
                                            className={`repo-picker-item ${isCurrent ? "selected" : ""}`}
                                            role="option"
                                            aria-selected={isCurrent}
                                            tabIndex={0}
                                            onClick={() => handleChooseFile(file)}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter" || e.key === " ") {
                                                    e.preventDefault();
                                                    handleChooseFile(file);
                                                }
                                            }}
                                        >
                                            <div className="repo-picker-item-main">
                                                <div className="repo-picker-item-title">
                                                    <FileText size={13} className="text-muted" />
                                                    <span className="repo-picker-file-path">{file.path}</span>
                                                    {isCurrent && (
                                                        <span className="badge badge-primary">
                                                            <Check size={11} /> Selected
                                                        </span>
                                                    )}
                                                    {isSuggested && (
                                                        <span className="badge badge-neutral">Suggested</span>
                                                    )}
                                                </div>
                                            </div>

                                            <a
                                                href={file.htmlUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="btn-icon primary"
                                                title={`Open ${file.path} on GitHub`}
                                                aria-label={`Open ${file.path} on GitHub`}
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <ExternalLink size={14} />
                                            </a>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <div className="modal-footer modal-footer-split">
                            <span className="text-muted tabular-nums meta-text-xs">
                                {rankedFiles.length} of {repoFiles.length} .md files
                            </span>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={resetAndClose}>
                                Cancel
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="repo-picker-toolbar">
                            <div className="search-input-wrap search-input-full">
                                <Search size={14} className="search-icon" aria-hidden="true" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search public repositories by name, description, or language..."
                                    aria-label="Search repositories"
                                    data-autofocus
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
                                {experiment.filePath && (
                                    <>
                                        {" · "}File: <code>{experiment.filePath}</code>
                                    </>
                                )}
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
                                            onClick={() => handleRepoRowClick(repo)}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter" || e.key === " ") {
                                                    e.preventDefault();
                                                    handleRepoRowClick(repo);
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

                                            <div className="repo-picker-actions">
                                                <button
                                                    type="button"
                                                    className="btn btn-outline btn-xs"
                                                    title={`Browse .md files inside ${repo.name}`}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        openRepoFiles(repo);
                                                    }}
                                                >
                                                    <FileText size={12} />
                                                    <span>Files</span>
                                                </button>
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
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <div className="modal-footer modal-footer-split">
                            <span className="text-muted tabular-nums meta-text-xs">
                                {rankedRepositories.length} of {repositories.length} public repositories
                            </span>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={resetAndClose}>
                                Cancel
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
