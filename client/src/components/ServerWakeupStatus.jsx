import React, { useEffect, useState } from "react";
import { Loader2, Server } from "lucide-react";

const EXPECTED_WAKEUP_SECONDS = 45;

function getWakeupStage(seconds) {
    if (seconds < 3) {
        return "Connecting to RecordX server...";
    }
    if (seconds < 12) {
        return "Waking up the backend server after inactivity...";
    }
    if (seconds < 28) {
        return "Starting database and authentication services (typically 30–45s)...";
    }
    if (seconds <= EXPECTED_WAKEUP_SECONDS) {
        return "Almost ready — completing your request...";
    }
    return "Still waiting on server startup — thank you for your patience...";
}

/**
 * Displays a calm, informative progress indicator when a login, sign-up,
 * or OAuth request waits on a cold-starting Render backend (up to ~45s).
 */
export default function ServerWakeupStatus({ isActive, actionLabel = "Signing in" }) {
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    useEffect(() => {
        if (!isActive) return;

        const startTime = Date.now();
        const interval = setInterval(() => {
            setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000));
        }, 500);

        return () => {
            clearInterval(interval);
            setElapsedSeconds(0);
        };
    }, [isActive]);

    // Only show the wakeup panel after 1.5s so fast responses feel instant.
    if (!isActive || elapsedSeconds < 2) return null;

    const progressPercent = Math.min(
        95,
        Math.round((elapsedSeconds / EXPECTED_WAKEUP_SECONDS) * 95)
    );

    return (
        <div className="server-wakeup-box" role="status" aria-live="polite">
            <div className="server-wakeup-top">
                <div className="server-wakeup-title">
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                    <span>{actionLabel} · Waking server</span>
                </div>
                <span className="server-wakeup-timer tabular-nums">
                    <Server size={12} aria-hidden="true" />
                    <span>{elapsedSeconds}s / ~{EXPECTED_WAKEUP_SECONDS}s</span>
                </span>
            </div>

            <div
                className="server-wakeup-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercent}
                aria-label="Server startup progress"
            >
                <div
                    className="server-wakeup-fill"
                    style={{ width: `${progressPercent}%` }}
                />
            </div>

            <p className="server-wakeup-message">{getWakeupStage(elapsedSeconds)}</p>
        </div>
    );
}
