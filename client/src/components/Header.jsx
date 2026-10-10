import React from "react";
import { Shield } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

export default function Header() {
    return (
        <header className="main-header">
            <div className="header-greeting">
                <h2>
                    Good morning, Admin <span className="wave">👋</span>
                </h2>
                <p>
                    Manage course catalog, subjects, and laboratory experiments with MongoDB.
                </p>
            </div>

            <div className="header-badge" style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                <ThemeToggle />
                <span className="badge badge-admin">
                    <Shield size={14} /> Admin Portal
                </span>
            </div>
        </header>
    );
}
