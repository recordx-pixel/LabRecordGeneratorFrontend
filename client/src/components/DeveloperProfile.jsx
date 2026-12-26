import React, { useState } from "react";
import { Coffee, ExternalLink, Heart } from "lucide-react";

const LINKEDIN_URL = "https://www.linkedin.com/in/prakathiswaran-s-5672b9372";
const GITHUB_URL = "https://github.com/prahathieswarans-ship-it";
// Set your live links directly here or via VITE_DONATE_URL / VITE_BUY_ME_A_COFFEE_URL.
const DONATE_URL = (import.meta.env.VITE_DONATE_URL || "").trim();
const BUY_ME_A_COFFEE_URL = (import.meta.env.VITE_BUY_ME_A_COFFEE_URL || "").trim();

function LinkedInIcon({ size = 14 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
        </svg>
    );
}

function GitHubIcon({ size = 14 }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2A10 10 0 0 0 2 12C2 16.42 4.87 20.17 8.84 21.5C9.34 21.58 9.5 21.27 9.5 21C9.5 20.77 9.5 20.14 9.5 19.31C6.73 19.91 6.14 17.97 6.14 17.97C5.68 16.81 5.03 16.5 5.03 16.5C4.12 15.88 5.1 15.9 5.1 15.9C6.1 15.97 6.63 16.93 6.63 16.93C7.5 18.45 8.97 18 9.54 17.76C9.63 17.11 9.89 16.67 10.17 16.42C7.95 16.17 5.62 15.31 5.62 11.5C5.62 10.39 6 9.5 6.65 8.79C6.55 8.54 6.2 7.5 6.75 6.15C6.75 6.15 7.59 5.88 9.5 7.17C10.29 6.95 11.15 6.84 12 6.84C12.85 6.84 13.71 6.95 14.5 7.17C16.41 5.88 17.25 6.15 17.25 6.15C17.8 7.5 17.45 8.54 17.35 8.79C18 9.5 18.38 10.39 18.38 11.5C18.38 15.32 16.04 16.16 13.81 16.41C14.17 16.72 14.5 17.33 14.5 18.26C14.5 19.6 14.5 20.68 14.5 21C14.5 21.27 14.66 21.59 15.17 21.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z" />
        </svg>
    );
}

/**
 * Creator attribution component.
 * - `hero` / `hero-surface`: Large featured card using /profile.webp as its background image,
 *   with LinkedIn, GitHub, Donate, and Buy Me a Coffee actions.
 * - `sidebar`: Compact footer badge for the Student & Admin portal sidebars.
 */
export default function DeveloperProfile({ variant = "sidebar", className = "" }) {
    const [notice, setNotice] = useState("");

    const handleUnconfiguredClick = (label) => {
        setNotice(`${label} link isn't configured yet — add it in DeveloperProfile.jsx or .env.`);
    };

    if (variant === "hero" || variant === "hero-surface") {
        const isSurface = variant === "hero-surface";
        return (
            <section
                className={`dev-hero-card dev-hero-bg-card ${isSurface ? "dev-hero-surface" : ""} ${className}`}
                aria-label="Developer profile"
                style={{ backgroundImage: "url(/profile.webp)" }}
            >
                <div className="dev-hero-scrim" aria-hidden="true" />
                <div className="dev-hero-content">
                    <div className="dev-hero-header">
                        <div className="dev-hero-meta">
                            <span className="dev-hero-eyebrow">Creator &amp; Developer</span>
                            <h3 className="dev-hero-name">Prakathiswaran S</h3>
                            <p className="dev-hero-role">Full-Stack Developer · Built RecordX</p>
                        </div>
                    </div>

                    <div className="dev-hero-actions">
                        <a
                            href={LINKEDIN_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="dev-hero-btn dev-hero-btn-linkedin"
                            aria-label="Connect with Prakathiswaran S on LinkedIn"
                        >
                            <LinkedInIcon size={15} />
                            <span>LinkedIn</span>
                            <ExternalLink size={12} className="dev-hero-ext" aria-hidden="true" />
                        </a>
                        <a
                            href={GITHUB_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="dev-hero-btn dev-hero-btn-github"
                            aria-label="View Prakathiswaran S on GitHub"
                        >
                            <GitHubIcon size={15} />
                            <span>GitHub</span>
                            <ExternalLink size={12} className="dev-hero-ext" aria-hidden="true" />
                        </a>
                    </div>

                    <div className="dev-hero-support">
                        {DONATE_URL ? (
                            <a
                                href={DONATE_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="dev-hero-btn dev-hero-btn-donate"
                            >
                                <Heart size={14} aria-hidden="true" />
                                <span>Donate</span>
                                <ExternalLink size={12} className="dev-hero-ext" aria-hidden="true" />
                            </a>
                        ) : (
                            <button
                                type="button"
                                className="dev-hero-btn dev-hero-btn-donate"
                                onClick={() => handleUnconfiguredClick("Donate")}
                            >
                                <Heart size={14} aria-hidden="true" />
                                <span>Donate</span>
                            </button>
                        )}

                        {BUY_ME_A_COFFEE_URL ? (
                            <a
                                href={BUY_ME_A_COFFEE_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="dev-hero-btn dev-hero-btn-coffee"
                            >
                                <Coffee size={14} aria-hidden="true" />
                                <span>Buy Me a Coffee</span>
                                <ExternalLink size={12} className="dev-hero-ext" aria-hidden="true" />
                            </a>
                        ) : (
                            <button
                                type="button"
                                className="dev-hero-btn dev-hero-btn-coffee"
                                onClick={() => handleUnconfiguredClick("Buy Me a Coffee")}
                            >
                                <Coffee size={14} aria-hidden="true" />
                                <span>Buy Me a Coffee</span>
                            </button>
                        )}
                    </div>

                    {notice && (
                        <p className="dev-hero-notice" role="status" aria-live="polite">
                            {notice}
                        </p>
                    )}
                </div>
            </section>
        );
    }

    return (
        <div className={`dev-profile dev-profile-${variant} ${className}`}>
            <img
                src="/profile.webp"
                alt="Prakathiswaran S"
                className="dev-profile-avatar"
                loading="lazy"
            />
            <div className="dev-profile-info">
                <span className="dev-profile-label">Built by</span>
                <span className="dev-profile-name">Prakathiswaran S</span>
            </div>
            <div className="dev-profile-links">
                <a
                    href={LINKEDIN_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dev-profile-link"
                    aria-label="Prakathiswaran S on LinkedIn"
                    title="LinkedIn"
                >
                    <LinkedInIcon />
                </a>
                <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dev-profile-link"
                    aria-label="Prakathiswaran S on GitHub"
                    title="GitHub"
                >
                    <GitHubIcon />
                </a>
            </div>
        </div>
    );
}
