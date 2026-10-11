import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { BookOpen, FlaskConical, User, Shield, GraduationCap, LogOut } from "lucide-react";

export default function Sidebar({ activeTab = "subjects", setActiveTab }) {
    const navigate = useNavigate();

    const handleAdminLogout = () => {
        localStorage.removeItem("recordx_admin_token");
        localStorage.removeItem("recordx_admin_user");
        navigate("/admin/login", { replace: true });
    };

    return (
        <aside className="sidebar">
            <div className="sidebar-brand">
                <div className="brand-logo">
                    <FlaskConical className="brand-icon" size={24} />
                </div>
                <div className="brand-text">
                    <h1>RecordX</h1>
                    <span className="brand-tagline">Admin Control Panel</span>
                </div>
            </div>

            <nav className="sidebar-nav">
                <div className="nav-section-title">Admin Management</div>
                <button
                    type="button"
                    className={`nav-item ${activeTab === "subjects" ? "active" : ""}`}
                    onClick={() => {
                        setActiveTab && setActiveTab("subjects");
                        document.querySelector(".subjects-section")?.scrollIntoView({ behavior: "smooth" });
                    }}
                >
                    <BookOpen size={18} />
                    <span>Subjects</span>
                </button>
                <button
                    type="button"
                    className={`nav-item ${activeTab === "experiments" ? "active" : ""}`}
                    onClick={() => {
                        setActiveTab && setActiveTab("experiments");
                        document.querySelector(".experiments-section")?.scrollIntoView({ behavior: "smooth" });
                    }}
                >
                    <FlaskConical size={18} />
                    <span>Experiments</span>
                </button>

                <div className="nav-section-title" style={{ marginTop: "1.5rem" }}>
                    Portals
                </div>
                <Link to="/" className="sidebar-portal-link" title="Navigate to Student Record Generator">
                    <GraduationCap size={18} />
                    <span>Student Portal</span>
                </Link>
            </nav>

            <div className="sidebar-footer">
                <div className="user-profile">
                    <div className="avatar">
                        <User size={18} />
                    </div>
                    <div className="user-info">
                        <span className="user-name">Administrator</span>
                        <span className="user-role">Laboratory Curator</span>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleAdminLogout}
                    className="sidebar-logout-btn"
                    title="Sign out of Admin Dashboard"
                    style={{
                        marginTop: "10px",
                        width: "100%",
                        padding: "8px 12px",
                        borderRadius: "8px",
                        border: "1px solid var(--border-color, #e2e8f0)",
                        background: "transparent",
                        color: "var(--text-secondary, #64748b)",
                        fontSize: "13px",
                        fontWeight: "600",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        transition: "all 0.2s"
                    }}
                >
                    <LogOut size={14} />
                    <span>Sign Out</span>
                </button>
            </div>
        </aside>
    );
}
