import React from "react";
import { Shield, GraduationCap, Sparkles } from "lucide-react";

export default function Header({ currentMode }) {
    return (
        <header className="main-header">
            <div className="header-greeting">
                <h2>
                    {currentMode === "admin" ? (
                        <>Good morning, Admin <span className="wave">👋</span></>
                    ) : (
                        <>Student Record Portal <Sparkles className="sparkle-icon" size={20} /></>
                    )}
                </h2>
                <p>
                    {currentMode === "admin"
                        ? "Manage your laboratory experiments and GitHub configurations."
                        : "Generate your laboratory record from your GitHub experiment repositories."}
                </p>
            </div>

            <div className="header-badge">
                {currentMode === "admin" ? (
                    <span className="badge badge-admin">
                        <Shield size={14} /> Admin
                    </span>
                ) : (
                    <span className="badge badge-student">
                        <GraduationCap size={14} /> Student View
                    </span>
                )}
            </div>
        </header>
    );
}
