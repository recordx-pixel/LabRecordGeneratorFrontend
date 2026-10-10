import React from "react";
import { Link } from "react-router-dom";
import { BookOpen, FlaskConical, User, Shield, GraduationCap } from "lucide-react";

export default function Sidebar({ activeTab = "subjects", setActiveTab }) {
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
            </div>
        </aside>
    );
}
