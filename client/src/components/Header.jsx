import React from "react";
import { Shield, Menu } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

export default function Header({ title = "Catalog Administration", subtitle, onOpenMenu }) {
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
                <ThemeToggle />
                <span className="badge badge-admin">
                    <Shield size={13} />
                    <span>Admin</span>
                </span>
            </div>
        </header>
    );
}
