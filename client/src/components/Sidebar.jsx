import React from "react";
import { BookOpen, FlaskConical, User, ShieldAlert, GraduationCap, FileCheck } from "lucide-react";

export default function Sidebar({ currentMode, setCurrentMode, activeTab, setActiveTab }) {
    return (
        <aside className="sidebar">
            <div className="sidebar-brand">
                <div className="brand-logo">
                    <FlaskConical className="brand-icon" size={24} />
                </div>
                <div className="brand-text">
                    <h1>RecordX</h1>
                    <span className="brand-tagline">Laboratory Records</span>
                </div>
            </div>

            <div className="mode-toggle">
                <button
                    className={`mode-btn ${currentMode === "admin" ? "active" : ""}`}
                    onClick={() => setCurrentMode("admin")}
                >
                    <ShieldAlert size={16} />
                    <span>Admin</span>
                </button>
                <button
                    className={`mode-btn ${currentMode === "student" ? "active" : ""}`}
                    onClick={() => setCurrentMode("student")}
                >
                    <GraduationCap size={16} />
                    <span>Student</span>
                </button>
            </div>

            {currentMode === "admin" ? (
                <nav className="sidebar-nav">
                    <div className="nav-section-title">Admin Navigation</div>
                    <button
                        className={`nav-item ${activeTab === "subjects" ? "active" : ""}`}
                        onClick={() => setActiveTab("subjects")}
                    >
                        <BookOpen size={18} />
                        <span>Subjects</span>
                    </button>
                    <button
                        className={`nav-item ${activeTab === "experiments" ? "active" : ""}`}
                        onClick={() => setActiveTab("experiments")}
                    >
                        <FlaskConical size={18} />
                        <span>Experiments</span>
                    </button>
                </nav>
            ) : (
                <nav className="sidebar-nav">
                    <div className="nav-section-title">Student Portal</div>
                    <button className="nav-item active">
                        <FileCheck size={18} />
                        <span>Generate Record</span>
                    </button>
                </nav>
            )}

            <div className="sidebar-footer">
                <div className="user-profile">
                    <div className="avatar">
                        <User size={18} />
                    </div>
                    <div className="user-info">
                        <span className="user-name">{currentMode === "admin" ? "Admin Mode" : "Student Mode"}</span>
                        <span className="user-role">
                            {currentMode === "admin" ? "Record Configuration" : "Record Generation"}
                        </span>
                    </div>
                </div>
            </div>
        </aside>
    );
}
