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
    Loader2
} from "lucide-react";
import "./AdminLoginPage.css";

import { useTheme } from "../context/ThemeContext";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function AdminLoginPage() {
    const navigate = useNavigate();
    const { theme, toggleTheme } = useTheme();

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

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setMessage("");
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
                        "Registration successful! Please check your email to verify your account before signing in."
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
                localStorage.setItem(
                    "recordx_admin_user",
                    JSON.stringify(data.user)
                );

                navigate("/admin", { replace: true });
            } else {
                localStorage.removeItem("recordx_admin_token");
                localStorage.removeItem("recordx_admin_user");

                localStorage.setItem("recordx_student_token", data.token);
                localStorage.setItem(
                    "recordx_student_user",
                    JSON.stringify(data.user)
                );

                navigate("/student", { replace: true });
            }
        } catch (err) {
            setError(err.message || "Unable to connect to the server");
        } finally {
            setLoading(false);
        }
    };

    const title =
        role === "admin"
            ? "RecordX Admin"
            : isRegistering
              ? "Student Registration"
              : "RecordX Student";

    const description =
        role === "admin"
            ? "Sign in with administrator credentials to manage courses and experiments."
            : isRegistering
              ? "Create your student account to generate verified lab records."
              : "Sign in with your verified email to access your laboratory records.";

    return (
        <main className="admin-login-page">
            <button
                type="button"
                className="login-theme-toggle"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
                {theme === "dark" ? "☀️ Light mode" : "🌙 Dark mode"}
            </button>

            <section className="admin-login-card">
                <div className="login-header-branding">
                    <div className="login-icon-circle">
                        <FlaskConical size={26} />
                    </div>
                    <h1>{title}</h1>
                    <p>{description}</p>
                </div>

                <div className="role-switch-container">
                    <button
                        type="button"
                        onClick={() => selectRole("student")}
                        disabled={loading}
                        aria-pressed={role === "student"}
                        className={`role-tab-btn ${role === "student" ? "active" : ""}`}
                    >
                        <GraduationCap size={18} />
                        <span>Student</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => selectRole("admin")}
                        disabled={loading}
                        aria-pressed={role === "admin"}
                        className={`role-tab-btn ${role === "admin" ? "active" : ""}`}
                    >
                        <Shield size={18} />
                        <span>Admin</span>
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    {role === "admin" && (
                        <div className="form-field-group">
                            <label htmlFor="admin-username">Admin Username</label>
                            <input
                                id="admin-username"
                                type="text"
                                value={username}
                                onChange={(event) =>
                                    setUsername(event.target.value)
                                }
                                placeholder="Enter admin username"
                                autoComplete="username"
                                required
                            />
                        </div>
                    )}

                    {role === "student" && !isRegistering && (
                        <div className="form-field-group">
                            <label htmlFor="student-login-email">
                                Email Address
                            </label>
                            <input
                                id="student-login-email"
                                type="email"
                                value={email}
                                onChange={(event) =>
                                    setEmail(event.target.value)
                                }
                                placeholder="e.g. student@college.edu"
                                autoComplete="email"
                                required
                            />
                        </div>
                    )}

                    {role === "student" && isRegistering && (
                        <>
                            <div className="form-field-group">
                                <label htmlFor="register-number">
                                    Register Number
                                </label>
                                <input
                                    id="register-number"
                                    type="text"
                                    value={registerNumber}
                                    onChange={(event) =>
                                        setRegisterNumber(event.target.value)
                                    }
                                    placeholder="e.g. 212225240107"
                                    autoComplete="off"
                                    required
                                />
                            </div>

                            <div className="form-field-group">
                                <label htmlFor="student-name">
                                    Student Full Name
                                </label>
                                <input
                                    id="student-name"
                                    type="text"
                                    value={studentName}
                                    onChange={(event) =>
                                        setStudentName(event.target.value)
                                    }
                                    placeholder="e.g. Alex Kumar"
                                    autoComplete="name"
                                    required
                                />
                            </div>

                            <div className="form-field-group">
                                <label htmlFor="github-username">
                                    GitHub Username
                                </label>
                                <input
                                    id="github-username"
                                    type="text"
                                    value={githubUsername}
                                    onChange={(event) =>
                                        setGithubUsername(event.target.value)
                                    }
                                    placeholder="e.g. alexkumar-git"
                                    autoComplete="off"
                                    required
                                />
                            </div>

                            <div className="form-field-group">
                                <label htmlFor="student-reg-email">
                                    College / Personal Email
                                </label>
                                <input
                                    id="student-reg-email"
                                    type="email"
                                    value={email}
                                    onChange={(event) =>
                                        setEmail(event.target.value)
                                    }
                                    placeholder="e.g. alex@college.edu"
                                    autoComplete="email"
                                    required
                                />
                            </div>
                        </>
                    )}

                    <div className="form-field-group">
                        <label htmlFor="password">Password</label>
                        <div className="password-input-wrapper">
                            <input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                value={password}
                                onChange={(event) =>
                                    setPassword(event.target.value)
                                }
                                placeholder={
                                    isRegistering
                                        ? "At least 8 characters"
                                        : "Enter your password"
                                }
                                autoComplete={
                                    isRegistering
                                        ? "new-password"
                                        : "current-password"
                                }
                                minLength={isRegistering ? 8 : undefined}
                                required
                            />
                            <button
                                type="button"
                                className="password-toggle-btn"
                                onClick={() => setShowPassword(!showPassword)}
                                title={showPassword ? "Hide password" : "Show password"}
                                tabIndex={-1}
                            >
                                {showPassword ? (
                                    <EyeOff size={18} />
                                ) : (
                                    <Eye size={18} />
                                )}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div role="alert" className="admin-login-error">
                            <AlertCircle size={16} />
                            <span>{error}</span>
                        </div>
                    )}

                    {message && (
                        <div role="status" className="admin-login-success">
                            <CheckCircle2 size={16} />
                            <span>{message}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        className="submit-auth-btn"
                        disabled={loading}
                    >
                        {loading ? (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                                <Loader2 size={18} className="animate-spin" />
                                <span>Please wait...</span>
                            </span>
                        ) : role === "admin" ? (
                            "Admin Sign In"
                        ) : isRegistering ? (
                            "Create Student Account"
                        ) : (
                            "Student Sign In"
                        )}
                    </button>
                </form>

                {role === "student" && (
                    <button
                        type="button"
                        className="admin-login-back"
                        disabled={loading}
                        onClick={() => {
                            setIsRegistering(!isRegistering);
                            setError("");
                            setMessage("");
                            setPassword("");
                        }}
                    >
                        {isRegistering
                            ? "Already registered? Sign in"
                            : "New student? Create an account"}
                    </button>
                )}

                {role === "admin" && (
                    <button
                        type="button"
                        className="admin-login-back"
                        disabled={loading}
                        onClick={() => selectRole("student")}
                    >
                        Switch to Student Portal
                    </button>
                )}
            </section>
        </main>
    );
}

export default AdminLoginPage;
