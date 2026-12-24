import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    FlaskConical,
    GraduationCap,
    Shield,
    Eye,
    EyeOff,
    CheckCircle2,
    AlertCircle,
    Loader2,
    GitBranch,
    FileCheck,
    BookOpen,
    Mail
} from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";
import ReportBugButton from "../components/ReportBugButton";
import ServerWakeupStatus from "../components/ServerWakeupStatus";
import {
    getGoogleAuthUrl,
    exchangeGoogleAuthCode,
    completeGoogleSignup
} from "../services/api";
import "./AdminLoginPage.css";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");
// Render free tier cold starts typically take 25–45 seconds.
const AUTH_REQUEST_TIMEOUT_MS = 50000;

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
    const activeRequestRef = useRef(null);
    const handledGoogleCodeRef = useRef("");

    const [role, setRole] = useState("student");
    const [isRegistering, setIsRegistering] = useState(false);

    // Form states
    const [username, setUsername] = useState("");
    const [registerNumber, setRegisterNumber] = useState("");
    const [email, setEmail] = useState("");
    const [studentName, setStudentName] = useState("");
    const [githubUsername, setGithubUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    // Google OAuth states
    const [googleLoading, setGoogleLoading] = useState(false);
    const [googleSignupSession, setGoogleSignupSession] = useState(null); // { signupToken, email }

    // Feedback states
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [serverStatus, setServerStatus] = useState("checking"); // "checking" | "ready" | "slow"

    // Pre-warm the Render backend as soon as the login page opens.
    useEffect(() => {
        const controller = new AbortController();
        const slowTimer = setTimeout(() => {
            setServerStatus((prev) => (prev === "checking" ? "slow" : prev));
        }, 1800);
        const abortTimer = setTimeout(() => controller.abort(), 50000);

        fetch(`${API_URL}/health`, { signal: controller.signal })
            .then((res) => {
                if (res.ok) setServerStatus("ready");
            })
            .catch(() => {
                // Ignore background pre-warm errors; main submit handles user errors.
            })
            .finally(() => {
                clearTimeout(slowTimer);
                clearTimeout(abortTimer);
            });

        return () => {
            clearTimeout(slowTimer);
            clearTimeout(abortTimer);
            controller.abort();
            if (activeRequestRef.current) {
                activeRequestRef.current.abort();
            }
        };
    }, []);

    const persistStudentSession = (token, user) => {
        localStorage.removeItem("recordx_admin_token");
        localStorage.removeItem("recordx_admin_user");
        localStorage.setItem("recordx_student_token", token);
        localStorage.setItem("recordx_student_user", JSON.stringify(user));
        navigate("/student", { replace: true });
    };

    // Handle redirect back from Google OAuth callback
    useEffect(() => {
        const googleStatus = searchParams.get("google");
        if (!googleStatus) return;

        if (googleStatus === "error") {
            const reason = searchParams.get("reason") || "oauth_failed";
            setRole("student");
            setError(GOOGLE_ERROR_MESSAGES[reason] || GOOGLE_ERROR_MESSAGES.oauth_failed);
            navigate("/", { replace: true });
            return;
        }

        const code = searchParams.get("code");
        if (!code || handledGoogleCodeRef.current === code) return;
        handledGoogleCodeRef.current = code;

        setRole("student");
        setError("");
        setMessage("");
        setGoogleLoading(true);

        exchangeGoogleAuthCode(code)
            .then((data) => {
                if (data.type === "authenticated" && data.token && data.user) {
                    persistStudentSession(data.token, data.user);
                    return;
                }
                if (data.type === "complete" && data.signupToken) {
                    setGoogleSignupSession({
                        signupToken: data.signupToken,
                        email: data.profile?.email || ""
                    });
                    setStudentName(data.profile?.studentName || "");
                    setEmail(data.profile?.email || "");
                    setIsRegistering(true);
                    navigate("/", { replace: true });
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
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchParams]);

    const handleGoogleStart = async () => {
        if (loading || googleLoading) return;
        setError("");
        setMessage("");
        setGoogleLoading(true);

        try {
            const authorizationUrl = await getGoogleAuthUrl();
            window.location.href = authorizationUrl;
        } catch (err) {
            setError(err.message || "Unable to connect to Google sign-in.");
            setGoogleLoading(false);
        }
    };

    const handleGoogleSignupSubmit = async (event) => {
        event.preventDefault();
        if (!googleSignupSession || loading) return;

        setError("");
        if (!registerNumber.trim()) {
            setError("Register number is required.");
            return;
        }
        if (!githubUsername.trim()) {
            setError("GitHub username is required.");
            return;
        }
        if (!studentName.trim()) {
            setError("Full name is required.");
            return;
        }

        setLoading(true);
        try {
            const data = await completeGoogleSignup({
                signupToken: googleSignupSession.signupToken,
                registerNumber: registerNumber.trim(),
                studentName: studentName.trim(),
                githubUsername: githubUsername.trim()
            });
            persistStudentSession(data.token, data.user);
        } catch (err) {
            setError(err.message || "Unable to complete account creation.");
        } finally {
            setLoading(false);
        }
    };

    const selectRole = (nextRole) => {
        setRole(nextRole);
        setIsRegistering(false);
        setGoogleSignupSession(null);
        setError("");
        setMessage("");
        setPassword("");
        setShowPassword(false);
    };

    const validateForm = () => {
        if (role === "admin") {
            if (!username.trim()) return "Please enter your administrator username.";
            if (!password) return "Please enter your password.";
            return "";
        }

        if (isRegistering) {
            if (!registerNumber.trim()) return "Register number is required.";
            if (!studentName.trim()) return "Student full name is required.";
            if (!githubUsername.trim()) return "GitHub username is required.";
            if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
                return "Please enter a valid email address.";
            }
            if (password.length < 8) {
                return "Password must be at least 8 characters long.";
            }
            return "";
        }

        if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            return "Please enter a valid email address.";
        }
        if (!password) return "Please enter your password.";
        return "";
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setMessage("");

        const validationError = validateForm();
        if (validationError) {
            setError(validationError);
            return;
        }

        // Prevent accidental duplicate submissions while a request is in flight.
        if (loading) return;

        setLoading(true);

        const controller = new AbortController();
        activeRequestRef.current = controller;
        let timedOut = false;
        const timeoutId = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, AUTH_REQUEST_TIMEOUT_MS);

        try {
            let endpoint;
            let payload;

            if (role === "admin") {
                endpoint = "/auth/login";
                payload = { username: username.trim(), password };
            } else if (isRegistering) {
                endpoint = "/auth/student/register";
                payload = {
                    registerNumber: registerNumber.trim(),
                    studentName: studentName.trim(),
                    githubUsername: githubUsername.trim(),
                    email: email.trim(),
                    password
                };
            } else {
                endpoint = "/auth/student/login";
                payload = {
                    email: email.trim(),
                    password
                };
            }

            const response = await fetch(`${API_URL}${endpoint}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload),
                signal: controller.signal
            });

            let data = null;
            const contentType = response.headers.get("content-type") || "";
            if (contentType.includes("application/json")) {
                data = await response.json();
            } else {
                const rawText = await response.text();
                if (!response.ok) {
                    throw new Error(
                        response.status >= 500
                            ? "The server is temporarily unavailable. Please try again in a moment."
                            : `Unexpected server response (${response.status}).`
                    );
                }
                try {
                    data = JSON.parse(rawText);
                } catch {
                    throw new Error("Received an invalid response from the server.");
                }
            }

            if (!response.ok || !data?.success) {
                throw new Error(data?.message || "Request failed. Please try again.");
            }

            if (isRegistering && role === "student") {
                setIsRegistering(false);
                setPassword("");
                setMessage(
                    data.message ||
                        "Registration successful. Please check your email inbox to verify your account before signing in."
                );
                return;
            }

            if (!data.token || !data.user) {
                throw new Error("The server did not return an authentication token.");
            }

            if (role === "admin") {
                localStorage.removeItem("recordx_student_token");
                localStorage.removeItem("recordx_student_user");

                localStorage.setItem("recordx_admin_token", data.token);
                localStorage.setItem("recordx_admin_user", JSON.stringify(data.user));

                navigate("/admin", { replace: true });
            } else {
                localStorage.removeItem("recordx_admin_token");
                localStorage.removeItem("recordx_admin_user");

                localStorage.setItem("recordx_student_token", data.token);
                localStorage.setItem("recordx_student_user", JSON.stringify(data.user));

                navigate("/student", { replace: true });
            }
        } catch (err) {
            if (err?.name === "AbortError") {
                if (timedOut) {
                    setError(
                        "The request timed out. The server may be waking up or experiencing an email delay — please try again."
                    );
                }
                return;
            }
            if (err instanceof TypeError) {
                setError(
                    "Unable to reach the server. Please check your internet connection and verify the backend URL."
                );
                return;
            }
            setError(err.message || "Unable to connect to the server.");
        } finally {
            clearTimeout(timeoutId);
            if (activeRequestRef.current === controller) {
                activeRequestRef.current = null;
            }
            setLoading(false);
        }
    };

    const isCompletingGoogle = Boolean(googleSignupSession) && role === "student";

    const heading =
        role === "admin"
            ? "Administrator Sign In"
            : isCompletingGoogle
              ? "Complete Student Profile"
              : isRegistering
                ? "Create Student Account"
                : "Student Sign In";

    const subheading =
        role === "admin"
            ? "Access course catalog management and experiment administration."
            : isCompletingGoogle
              ? "Your Google email is verified. Enter your college register number and GitHub username to finish."
              : isRegistering
                ? "Register with your college details to generate verified lab records."
                : "Sign in with your verified email address to open your lab record workspace.";

    return (
        <main className="auth-shell">
            <a href="#auth-card-main" className="skip-link">
                Skip to sign in form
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
                </div>

                <div className="auth-brand-footer">
                    RecordX Academic Portal · Verified student and faculty access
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
                    <ReportBugButton
                        role={role === "admin" ? "admin" : "guest"}
                        reporterEmail={role === "student" ? email : ""}
                    />
                    <ThemeToggle />
                </div>

                <div className="auth-card-wrapper">
                    <div id="auth-card-main" className="auth-card" tabIndex={-1}>
                        <div className="auth-card-header">
                            <h1>{heading}</h1>
                            <p>{subheading}</p>
                            {serverStatus !== "checking" && (
                                <div
                                    className={`server-status-pill ${serverStatus === "ready" ? "ready" : ""}`}
                                    aria-live="polite"
                                >
                                    <span className="server-status-dot" aria-hidden="true" />
                                    <span>
                                        {serverStatus === "ready"
                                            ? "Server ready"
                                            : "Waking backend server…"}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div
                            className="role-switch-container"
                            role="group"
                            aria-label="Account role"
                        >
                            <button
                                type="button"
                                onClick={() => selectRole("student")}
                                disabled={loading}
                                aria-pressed={role === "student"}
                                className={`role-tab-btn ${role === "student" ? "active" : ""}`}
                            >
                                <GraduationCap size={16} aria-hidden="true" />
                                <span>Student</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => selectRole("admin")}
                                disabled={loading}
                                aria-pressed={role === "admin"}
                                className={`role-tab-btn ${role === "admin" ? "active" : ""}`}
                            >
                                <Shield size={16} aria-hidden="true" />
                                <span>Admin</span>
                            </button>
                        </div>

                        {isCompletingGoogle ? (
                            <form onSubmit={handleGoogleSignupSubmit} className="auth-form" noValidate>
                                <div className="google-verified-pill">
                                    <CheckCircle2 size={16} aria-hidden="true" />
                                    <span>Verified: {googleSignupSession.email}</span>
                                </div>

                                <div className="auth-two-col">
                                    <div className="form-group">
                                        <label htmlFor="google-reg-number">Register Number</label>
                                        <input
                                            id="google-reg-number"
                                            type="text"
                                            className="form-control tabular-nums"
                                            value={registerNumber}
                                            onChange={(e) => {
                                                setRegisterNumber(e.target.value);
                                                if (error) setError("");
                                            }}
                                            placeholder="212225240107"
                                            autoFocus
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="google-gh-user">GitHub Username</label>
                                        <input
                                            id="google-gh-user"
                                            type="text"
                                            className="form-control"
                                            value={githubUsername}
                                            onChange={(e) => {
                                                setGithubUsername(e.target.value);
                                                if (error) setError("");
                                            }}
                                            placeholder="octocat"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="google-student-name">Full Name</label>
                                    <input
                                        id="google-student-name"
                                        type="text"
                                        className="form-control"
                                        value={studentName}
                                        onChange={(e) => {
                                            setStudentName(e.target.value);
                                            if (error) setError("");
                                        }}
                                        placeholder="Enter your full name"
                                        autoComplete="name"
                                        required
                                    />
                                </div>

                                {error && (
                                    <div role="alert" className="auth-alert auth-alert-error">
                                        <AlertCircle size={16} />
                                        <span>{error}</span>
                                    </div>
                                )}

                                <ServerWakeupStatus
                                    isActive={loading}
                                    actionLabel="Creating account"
                                />

                                <button
                                    type="submit"
                                    className="btn btn-primary auth-submit-btn"
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" />
                                            <span>Finishing setup...</span>
                                        </>
                                    ) : (
                                        "Create Account & Sign In"
                                    )}
                                </button>

                                <div className="auth-divider-row auth-divider-compact">
                                    <button
                                        type="button"
                                        className="auth-text-link"
                                        disabled={loading}
                                        onClick={() => {
                                            setGoogleSignupSession(null);
                                            setIsRegistering(false);
                                            setError("");
                                        }}
                                    >
                                        Cancel and return to sign in
                                    </button>
                                </div>
                            </form>
                        ) : (
                        <>
                        {role === "student" && (
                            <>
                                <button
                                    type="button"
                                    className="google-auth-btn"
                                    onClick={handleGoogleStart}
                                    disabled={loading || googleLoading}
                                >
                                    {googleLoading ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" />
                                            <span>Connecting to Google...</span>
                                        </>
                                    ) : (
                                        <>
                                            <GoogleMark />
                                            <span>
                                                {isRegistering
                                                    ? "Sign up with Google"
                                                    : "Continue with Google"}
                                            </span>
                                        </>
                                    )}
                                </button>
                                <div className="auth-or-divider" aria-hidden="true">
                                    <span>or with email</span>
                                </div>
                            </>
                        )}

                        <form onSubmit={handleSubmit} className="auth-form" noValidate>
                            {role === "admin" && (
                                <div className="form-group">
                                    <label htmlFor="admin-username">Username</label>
                                    <input
                                        id="admin-username"
                                        type="text"
                                        className="form-control"
                                        value={username}
                                        onChange={(e) => {
                                            setUsername(e.target.value);
                                            if (error) setError("");
                                        }}
                                        placeholder="Enter administrator username"
                                        autoComplete="username"
                                        required
                                    />
                                </div>
                            )}

                            {role === "student" && !isRegistering && (
                                <div className="form-group">
                                    <label htmlFor="student-login-email">Email Address</label>
                                    <input
                                        id="student-login-email"
                                        type="email"
                                        className="form-control"
                                        value={email}
                                        onChange={(e) => {
                                            setEmail(e.target.value);
                                            if (error) setError("");
                                        }}
                                        placeholder="student@college.edu"
                                        autoComplete="email"
                                        required
                                    />
                                </div>
                            )}

                            {role === "student" && isRegistering && (
                                <>
                                    <fieldset className="auth-fieldset">
                                        <legend className="auth-fieldset-legend">
                                            Academic Identity
                                        </legend>
                                        <div className="auth-two-col">
                                            <div className="form-group">
                                                <label htmlFor="register-number">Register Number</label>
                                                <input
                                                    id="register-number"
                                                    type="text"
                                                    className="form-control tabular-nums"
                                                    value={registerNumber}
                                                    onChange={(e) => {
                                                        setRegisterNumber(e.target.value);
                                                        if (error) setError("");
                                                    }}
                                                    placeholder="212225240107"
                                                    autoComplete="off"
                                                    required
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label htmlFor="github-username">GitHub Username</label>
                                                <input
                                                    id="github-username"
                                                    type="text"
                                                    className="form-control"
                                                    value={githubUsername}
                                                    onChange={(e) => {
                                                        setGithubUsername(e.target.value);
                                                        if (error) setError("");
                                                    }}
                                                    placeholder="octocat"
                                                    autoComplete="off"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor="student-name">Full Name</label>
                                            <input
                                                id="student-name"
                                                type="text"
                                                className="form-control"
                                                value={studentName}
                                                onChange={(e) => {
                                                    setStudentName(e.target.value);
                                                    if (error) setError("");
                                                }}
                                                placeholder="Enter your full name"
                                                autoComplete="name"
                                                required
                                            />
                                        </div>
                                    </fieldset>

                                    <fieldset className="auth-fieldset">
                                        <legend className="auth-fieldset-legend">
                                            Account Credentials
                                        </legend>
                                        <div className="form-group">
                                            <label htmlFor="student-reg-email">Email Address</label>
                                            <input
                                                id="student-reg-email"
                                                type="email"
                                                className="form-control"
                                                value={email}
                                                onChange={(e) => {
                                                    setEmail(e.target.value);
                                                    if (error) setError("");
                                                }}
                                                placeholder="student@college.edu"
                                                autoComplete="email"
                                                required
                                            />
                                            <span className="input-hint">
                                                A verification link will be sent to this address.
                                            </span>
                                        </div>
                                    </fieldset>
                                </>
                            )}

                            <div className="form-group">
                                <label htmlFor="password">Password</label>
                                <div className="password-input-wrapper">
                                    <input
                                        id="password"
                                        type={showPassword ? "text" : "password"}
                                        className="form-control"
                                        value={password}
                                        onChange={(e) => {
                                            setPassword(e.target.value);
                                            if (error) setError("");
                                        }}
                                        placeholder={
                                            isRegistering
                                                ? "Minimum 8 characters"
                                                : "Enter your password"
                                        }
                                        autoComplete={
                                            isRegistering ? "new-password" : "current-password"
                                        }
                                        minLength={isRegistering ? 8 : undefined}
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle-btn"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                        title={showPassword ? "Hide password" : "Show password"}
                                    >
                                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            {error && (
                                <div role="alert" className="auth-alert auth-alert-error">
                                    <AlertCircle size={16} />
                                    <span>{error}</span>
                                </div>
                            )}

                            {message && (
                                <div role="status" className="auth-alert auth-alert-success">
                                    <CheckCircle2 size={16} />
                                    <div>
                                        <div>{message}</div>
                                    </div>
                                </div>
                            )}

                            {role === "student" && isRegistering && !message && (
                                <div className="auth-alert auth-alert-info">
                                    <Mail size={16} />
                                    <span>
                                        Verify your email from your inbox after registering to activate sign-in.
                                    </span>
                                </div>
                            )}

                            <ServerWakeupStatus
                                isActive={loading || googleLoading}
                                actionLabel={
                                    googleLoading
                                        ? "Connecting Google"
                                        : isRegistering
                                          ? "Creating account"
                                          : "Signing in"
                                }
                            />

                            <button
                                type="submit"
                                className="btn btn-primary auth-submit-btn"
                                disabled={loading || googleLoading}
                            >
                                {loading ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        <span>{isRegistering ? "Creating account..." : "Signing in..."}</span>
                                    </>
                                ) : role === "admin" ? (
                                    "Sign In as Admin"
                                ) : isRegistering ? (
                                    "Create Account"
                                ) : (
                                    "Sign In"
                                )}
                            </button>
                        </form>

                        <div className="auth-divider-row">
                            {role === "student" ? (
                                <>
                                    <span>
                                        {isRegistering
                                            ? "Already have an account? "
                                            : "New to RecordX? "}
                                    </span>
                                    <button
                                        type="button"
                                        className="auth-text-link"
                                        disabled={loading || googleLoading}
                                        onClick={() => {
                                            setIsRegistering((prev) => !prev);
                                            setError("");
                                            setMessage("");
                                            setPassword("");
                                            setShowPassword(false);
                                        }}
                                    >
                                        {isRegistering ? "Sign in" : "Create student account"}
                                    </button>
                                </>
                            ) : (
                                <button
                                    type="button"
                                    className="auth-text-link"
                                    disabled={loading}
                                    onClick={() => selectRole("student")}
                                >
                                    Return to student sign in
                                </button>
                            )}
                        </div>
                        </>
                        )}
                    </div>
                </div>
            </section>
        </main>
    );
}

export default AdminLoginPage;
