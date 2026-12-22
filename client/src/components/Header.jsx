import React from "react";
import { Shield, Menu } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import ReportBugButton from "./ReportBugButton";

export default function Header({ title = "Catalog Administration", subtitle, onOpenMenu }) {
    let adminName = "Administrator";
    try {
        const stored = JSON.parse(localStorage.getItem("recordx_admin_user") || "null");
        if (stored?.username) adminName = stored.username;
    } catch {
        // Ignore parse error
    }

    return (
        <header className="main-header">
            <div className="header-left">
                <button
                    type="button"
                    className="mobile-menu-btn"
                    onClick={onOpenMenu}
                    aria-label="Open navigation menu"
                >
                    <Menu size={18} />
                </button>
                <div className="header-greeting">
                    <h2>{title}</h2>
                    {subtitle && <p>{subtitle}</p>}
                </div>
            </div>

            <div className="header-actions">
                <ReportBugButton role="admin" reporterName={adminName} />
                <ThemeToggle />
                <span className="badge badge-admin">
                    <Shield size={13} />
                    <span>Admin</span>
                </span>
            </div>
        </header>
    );
}
