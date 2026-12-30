import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    FlaskConical,
    AlertCircle,
    Loader2,
    GitBranch,
    FileCheck,
    BookOpen
} from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";
import ReportBugButton from "../components/ReportBugButton";
import ServerWakeupStatus from "../components/ServerWakeupStatus";
import DeveloperProfile from "../components/DeveloperProfile";
import {
    getGoogleAuthUrl,
    exchangeGoogleAuthCode
} from "../services/api";
import {
    checkBackendRootStatus,
    waitForBackendReady
} from "../utils/serverHealth";
import "./AdminLoginPage.css";

const GOOGLE_ERROR_MESSAGES = {
    access_denied: "Google sign-in was cancelled.",
    invalid_state: "Google sign-in session expired. Please try again.",
    invalid_request: "Invalid Google callback parameters. Please try again.",
    not_configured: "Google sign-in is not configured on the server yet.",
    token_exchange_failed: "Unable to complete Google authorization. Please try again.",
    profile_fetch_failed: "Could not read your Google profile. Please try again.",
    email_not_verified: "Your Google account email must be verified to sign in.",
    email_linked_other_google: "This email is already linked to a different Google account.",
    oauth_failed: "Google sign-in failed. Please try again.",
    callback_failed: "Something went wrong during Google sign-in. Please try again."
};

function GoogleMark() {
    return (
        <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
            <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
        </svg>
    );
}

function AdminLoginPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const handledGoogleCodeRef = useRef("");

    const [googleLoading, setGoogleLoading] = useState(false);
    const [error, setError] = useState("");
    const [serverStatus, setServerStatus] = useState("checking"); // "checking" | "ready" | "slow"

    // Check the backend root URL webpage content on mount to detect Render cold start vs ready.
    useEffect(() => {
        const controller = new AbortController();
        const slowTimer = setTimeout(() => {
            setServerStatus((prev) => (prev === "checking" ? "slow" : prev));
        }, 1800);

        waitForBackendReady({
            signal: controller.signal,
            onStatusChange: (nextStatus) => {
                setServerStatus(nextStatus);
            },
            maxWaitMs: 50000,
            pollIntervalMs: 3000
        }).finally(() => {
            clearTimeout(slowTimer);
        });

        return () => {
            clearTimeout(slowTimer);
            controller.abort();
        };
    }, []);

    // Handle redirect back from Google OAuth callback (auto-routes admin -> /admin, student -> /student).
    useEffect(() => {
        const googleStatus = searchParams.get("google");
        if (!googleStatus) return;

        if (googleStatus === "error") {
            const reason = searchParams.get("reason") || "oauth_failed";
            setError(GOOGLE_ERROR_MESSAGES[reason] || GOOGLE_ERROR_MESSAGES.oauth_failed);
            navigate("/", { replace: true });
            return;
        }

        const code = searchParams.get("code");
        if (!code || handledGoogleCodeRef.current === code) return;
        handledGoogleCodeRef.current = code;

        setError("");
        setGoogleLoading(true);

        exchangeGoogleAuthCode(code)
            .then((data) => {
                if (data.type === "admin_authenticated" && data.token && data.user) {
                    localStorage.removeItem("recordx_student_token");
                    localStorage.removeItem("recordx_student_user");
                    localStorage.setItem("recordx_admin_token", data.token);
                    localStorage.setItem("recordx_admin_user", JSON.stringify(data.user));
                    navigate("/admin", { replace: true });
                    return;
                }
                if (data.type === "authenticated" && data.token && data.user) {
                    localStorage.removeItem("recordx_admin_token");
                    localStorage.removeItem("recordx_admin_user");
                    localStorage.setItem("recordx_student_token", data.token);
                    localStorage.setItem("recordx_student_user", JSON.stringify(data.user));
                    navigate("/student", { replace: true });
                    return;
                }
                throw new Error("Unexpected Google sign-in response.");
            })
            .catch((err) => {
                setError(err.message || "Unable to complete Google sign-in.");
                navigate("/", { replace: true });
            })
            .finally(() => {
                setGoogleLoading(false);
            });
    }, [searchParams, navigate]);

    const handleGoogleStart = async () => {
        if (googleLoading) return;
        setError("");
        setGoogleLoading(true);

        try {
            // Confirm backend root webpage content shows the Render server is awake before starting OAuth.
            if (serverStatus !== "ready") {
                const probe = await checkBackendRootStatus({ timeoutMs: 10000 });
                if (probe.status !== "ready") {
                    setServerStatus("slow");
                    const ready = await waitForBackendReady({
                        onStatusChange: setServerStatus,
                        maxWaitMs: 45000,
                        pollIntervalMs: 3000
                    });
                    if (!ready) {
                        throw new Error(
                            "The backend server is still waking up. Please try again in a few seconds."
                        );
                    }
                } else {
                    setServerStatus("ready");
                }
            }

            const authorizationUrl = await getGoogleAuthUrl();
            setServerStatus("ready");
            window.location.href = authorizationUrl;
        } catch (err) {
            setError(err.message || "Unable to connect to Google sign-in.");
            setGoogleLoading(false);
        }
    };

    const isServerWaking = serverStatus !== "ready";
    const showWakeupAnimation = googleLoading && isServerWaking;

    return (
        <main className="auth-shell">
            <a href="#auth-card-main" className="skip-link">
                Skip to sign in
            </a>

            {/* Institutional Left Brand Panel */}
            <aside className="auth-brand-panel" aria-label="About RecordX">
                <div className="auth-brand-top">
                    <div className="auth-brand-mark" aria-hidden="true">
                        <FlaskConical size={20} />
                    </div>
                    <div>
                        <div className="auth-brand-name">RecordX</div>
                        <span className="auth-brand-sub">Academic Laboratory Platform</span>
                    </div>
                </div>

                <div className="auth-brand-body">
                    <h2>Structured laboratory records, built from your code.</h2>
                    <p>
                        RecordX helps students match course experiments with GitHub repositories,
                        review formatted academic records, and export submission-ready PDFs.
                    </p>

                    <ul className="auth-feature-list">
                        <li>
                            <span className="auth-feature-icon" aria-hidden="true">
                                <BookOpen size={15} />
                            </span>
                            <span>Standardized subject catalogs maintained by faculty administrators.</span>
                        </li>
                        <li>
                            <span className="auth-feature-icon" aria-hidden="true">
                                <GitBranch size={15} />
                            </span>
                            <span>Automatic repository matching against public student GitHub profiles.</span>
                        </li>
                        <li>
                            <span className="auth-feature-icon" aria-hidden="true">
                                <FileCheck size={15} />
                            </span>
                            <span>Editable academic preview with declaration approval and PDF export.</span>
                        </li>
                    </ul>

                    <DeveloperProfile variant="hero" />
                </div>

                <div className="auth-brand-footer">
                    <div className="auth-brand-footer-note">
                        RecordX Academic Portal · Verified student and faculty access
                    </div>
                </div>
            </aside>

            {/* Right Auth Form Panel */}
            <section className="auth-form-panel">
                <div className="auth-topbar">
                    <div className="auth-mobile-brand">
                        <div className="brand-logo-light" aria-hidden="true">
                            <FlaskConical size={18} />
                        </div>
                        <span>RecordX</span>
                    </div>
                    <ReportBugButton role="guest" reporterEmail="" />
                    <ThemeToggle />
                </div>

                <div className="auth-card-wrapper">
                    <div
                        id="auth-card-main"
                        className={`auth-card ${showWakeupAnimation ? "is-loading" : ""}`}
                        tabIndex={-1}
                    >
                        {showWakeupAnimation && (
                            <div className="auth-card-loading-bar" aria-hidden="true" />
                        )}

                        <div className="auth-card-header">
                            <h1>Sign in to RecordX</h1>
                            <p>
                                Continue with your Google account. Administrators and students are routed automatically to their workspace.
                            </p>
                            <div
                                className={`server-status-pill ${serverStatus}`}
                                aria-live="polite"
                            >
                                <span className="server-status-dot" aria-hidden="true" />
                                <span>
                                    {serverStatus === "ready"
                                        ? "Server ready"
                                        : serverStatus === "slow"
                                          ? "Waking backend server…"
                                          : "Connecting to server…"}
                                </span>
                            </div>
                        </div>

                        <div className="auth-form">
                            <button
                                type="button"
                                className={`google-auth-btn ${showWakeupAnimation ? "is-loading" : ""}`}
                                onClick={handleGoogleStart}
                                disabled={googleLoading}
                            >
                                {googleLoading ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        <span>Connecting to Google...</span>
                                    </>
                                ) : (
                                    <>
                                        <GoogleMark />
                                        <span>Continue with Google</span>
                                    </>
                                )}
                            </button>

                            {error && (
                                <div role="alert" className="auth-alert auth-alert-error">
                                    <AlertCircle size={16} />
                                    <span>{error}</span>
                                </div>
                            )}

                            <ServerWakeupStatus
                                isActive={showWakeupAnimation}
                                actionLabel="Connecting Google"
                            />
                        </div>
                    </div>
                </div>

                <div className="auth-mobile-dev-footer">
                    <DeveloperProfile variant="hero-surface" />
                </div>
            </section>
        </main>
    );
}

export default AdminLoginPage;
