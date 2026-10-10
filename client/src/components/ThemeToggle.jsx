import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

export default function ThemeToggle({ className = "", showLabel = true }) {
    const { theme, toggleTheme } = useTheme();

    return (
        <button
            type="button"
            className={`theme-toggle-btn ${className}`}
            onClick={toggleTheme}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
            <div className="theme-toggle-icon-wrap">
                {theme === "dark" ? (
                    <Sun size={16} className="sun-icon" />
                ) : (
                    <Moon size={16} className="moon-icon" />
                )}
            </div>
            {showLabel && (
                <span className="theme-toggle-label">
                    {theme === "dark" ? "Light Mode" : "Dark Mode"}
                </span>
            )}
        </button>
    );
}
