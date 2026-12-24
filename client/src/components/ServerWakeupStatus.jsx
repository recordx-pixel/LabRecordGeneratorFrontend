import React, { useEffect, useState } from "react";
import { Check, Loader2, Server } from "lucide-react";

const EXPECTED_WAKEUP_SECONDS = 45;

const WAKEUP_STEPS = [
    { id: "connect", label: "Connect" },
    { id: "wake", label: "Wake Server" },
    { id: "auth", label: "Authenticate" }
];

function getActiveStepIndex(seconds) {
    if (seconds < 3) return 0;
    if (seconds < 28) return 1;
    return 2;
}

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
 * Displays an animated, informative progress indicator when a login, sign-up,
 * or OAuth request connects to or wakes up the backend server.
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

    if (!isActive) return null;

    const activeStepIndex = getActiveStepIndex(elapsedSeconds);
    const progressPercent = Math.min(
        95,
        Math.max(8, Math.round((elapsedSeconds / EXPECTED_WAKEUP_SECONDS) * 95))
    );

    return (
        <div className="server-wakeup-box" role="status" aria-live="polite">
            <div className="server-wakeup-top">
                <div className="server-wakeup-title">
                    <span className="server-wakeup-beacon" aria-hidden="true">
                        <Loader2 size={14} className="animate-spin" />
                    </span>
                    <span>
                        {elapsedSeconds < 2
                            ? `${actionLabel}…`
                            : `${actionLabel} · Waking server`}
                    </span>
                </div>
                <span className="server-wakeup-timer tabular-nums">
                    <Server size={12} aria-hidden="true" />
                    <span>
                        {elapsedSeconds}s / ~{EXPECTED_WAKEUP_SECONDS}s
                    </span>
                </span>
            </div>

            <div className="server-wakeup-steps" aria-hidden="true">
                {WAKEUP_STEPS.map((step, index) => {
                    const isDone = index < activeStepIndex;
                    const isCurrent = index === activeStepIndex;
                    return (
                        <div
                            key={step.id}
                            className={`server-wakeup-step ${isDone ? "is-done" : ""} ${isCurrent ? "is-active" : ""}`}
                        >
                            <span className="server-wakeup-step-node">
                                {isDone ? <Check size={10} strokeWidth={3} /> : index + 1}
                            </span>
                            <span className="server-wakeup-step-label">{step.label}</span>
                        </div>
                    );
                })}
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
