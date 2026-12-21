import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

export default function ThemeToggle({ className = "", showLabel = true }) {
    const { theme, toggleTheme } = useTheme();
    const isDark = theme === "dark";

    return (
        <button
            type="button"
            className={`theme-toggle-btn ${className}`}
            onClick={toggleTheme}
            title={`Switch to ${isDark ? "light" : "dark"} mode`}
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
        >
            <span className="theme-toggle-icon-wrap" aria-hidden="true">
                {isDark ? <Sun size={15} /> : <Moon size={15} />}
            </span>
            {showLabel && (
                <span className="theme-toggle-label">
                    {isDark ? "Light" : "Dark"}
                </span>
            )}
        </button>
    );
}
