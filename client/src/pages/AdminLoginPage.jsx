import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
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
import "./AdminLoginPage.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function AdminLoginPage() {
    const navigate = useNavigate();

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

    // Feedback states
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const selectRole = (nextRole) => {
        setRole(nextRole);
        setIsRegistering(false);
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

        setLoading(true);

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
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Request failed");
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
            setError(err.message || "Unable to connect to the server.");
        } finally {
            setLoading(false);
        }
    };

    const heading =
        role === "admin"
            ? "Administrator Sign In"
            : isRegistering
              ? "Create Student Account"
              : "Student Sign In";

    const subheading =
        role === "admin"
            ? "Access course catalog management and experiment administration."
            : isRegistering
              ? "Register with your college details to generate verified lab records."
              : "Sign in with your verified email address to open your lab record workspace.";

    return (
        <main className="auth-shell">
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
                    <ThemeToggle />
                </div>

                <div className="auth-card-wrapper">
                    <div className="auth-card">
                        <div className="auth-card-header">
                            <h1>{heading}</h1>
                            <p>{subheading}</p>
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

                            <button
                                type="submit"
                                className="btn btn-primary auth-submit-btn"
                                disabled={loading}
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
                                        disabled={loading}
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
                    </div>
                </div>
            </section>
        </main>
    );
}

export default AdminLoginPage;
