import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { BookOpen, FlaskConical, GraduationCap, LogOut, X, Bug, BookPlus, FileText } from "lucide-react";
import DeveloperProfile from "./DeveloperProfile";

export default function Sidebar({
    activeTab = "subjects",
    setActiveTab,
    subjectCount = 0,
    experimentCount = 0,
    pendingRequestCount = 0,
    openBugCount = 0,
    isOpen = false,
    onClose
}) {
    const navigate = useNavigate();

    let adminUsername = "Administrator";
    try {
        const stored = JSON.parse(localStorage.getItem("recordx_admin_user") || "null");
        if (stored?.username) adminUsername = stored.username;
    } catch {
        // Keep default label
    }

    const initials = adminUsername.slice(0, 2).toUpperCase();

    const handleAdminLogout = () => {
        localStorage.removeItem("recordx_admin_token");
        localStorage.removeItem("recordx_admin_user");
        navigate("/admin/login", { replace: true });
    };

    const handleSelectTab = (tab) => {
        if (setActiveTab) setActiveTab(tab);
        if (onClose) onClose();
    };

    return (
        <>
            <div
                className={`sidebar-overlay ${isOpen ? "open" : ""}`}
                onClick={onClose}
                aria-hidden="true"
            />
            <aside className={`sidebar ${isOpen ? "open" : ""}`} aria-label="Admin navigation">
                <div className="sidebar-brand">
                    <div className="sidebar-brand-link">
                        <div className="brand-logo" aria-hidden="true">
                            <FlaskConical size={18} />
                        </div>
                        <div className="brand-text">
                            <h1>RecordX</h1>
                            <span className="brand-tagline">Admin Console</span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="sidebar-close-btn"
                        onClick={onClose}
                        aria-label="Close navigation menu"
                    >
                        <X size={18} />
                    </button>
                </div>

                <nav className="sidebar-nav">
                    <div className="nav-section-title">Catalog Management</div>
                    <button
                        type="button"
                        className={`nav-item ${activeTab === "subjects" ? "active" : ""}`}
                        onClick={() => handleSelectTab("subjects")}
                    >
                        <span className="nav-item-main">
                            <BookOpen size={16} />
                            <span>Subjects</span>
                        </span>
                        <span className="nav-count">{subjectCount}</span>
                    </button>
                    <button
                        type="button"
                        className={`nav-item ${activeTab === "experiments" ? "active" : ""}`}
                        onClick={() => handleSelectTab("experiments")}
                    >
                        <span className="nav-item-main">
                            <FlaskConical size={16} />
                            <span>Experiments</span>
                        </span>
                        <span className="nav-count">{experimentCount}</span>
                    </button>
                    <button
                        type="button"
                        className={`nav-item ${activeTab === "generator" ? "active" : ""}`}
                        onClick={() => handleSelectTab("generator")}
                    >
                        <span className="nav-item-main">
                            <FileText size={16} />
                            <span>Record Generator</span>
                        </span>
                    </button>
                    <button
                        type="button"
                        className={`nav-item ${activeTab === "requests" ? "active" : ""}`}
                        onClick={() => handleSelectTab("requests")}
                    >
                        <span className="nav-item-main">
                            <BookPlus size={16} />
                            <span>Subject Requests</span>
                        </span>
                        <span className="nav-count">{pendingRequestCount}</span>
                    </button>
                    <button
                        type="button"
                        className={`nav-item ${activeTab === "bugs" ? "active" : ""}`}
                        onClick={() => handleSelectTab("bugs")}
                    >
                        <span className="nav-item-main">
                            <Bug size={16} />
                            <span>Bug Reports</span>
                        </span>
                        <span className="nav-count">{openBugCount}</span>
                    </button>

                    <div className="nav-section-title nav-section-spaced">
                        Portals
                    </div>
                    <Link
                        to="/"
                        className="sidebar-portal-link"
                        onClick={onClose}
                        title="Open Student Portal sign in"
                    >
                        <GraduationCap size={16} />
                        <span>Student Portal</span>
                    </Link>
                </nav>

                <div className="sidebar-footer">
                    <div className="user-profile">
                        <div className="avatar" aria-hidden="true">
                            {initials}
                        </div>
                        <div className="user-info">
                            <span className="user-name">{adminUsername}</span>
                            <span className="user-role">Administrator</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleAdminLogout}
                        className="sidebar-logout-btn"
                    >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                    </button>

                    <DeveloperProfile variant="sidebar" />
                </div>
            </aside>
        </>
    );
}
