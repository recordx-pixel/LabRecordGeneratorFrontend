import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { CheckCircle2, XCircle, Loader2, ArrowLeft, FlaskConical } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import "./AdminLoginPage.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function VerifyEmailPage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { theme, toggleTheme } = useTheme();

    const [status, setStatus] = useState("loading"); // "loading" | "success" | "error"
    const [message, setMessage] = useState("Verifying your email address...");

    useEffect(() => {
        const token = searchParams.get("token");

        if (!token || !token.trim()) {
            setStatus("error");
            setMessage("No verification token was provided. Please check the link in your email.");
            return;
        }

        let isMounted = true;

        const verifyToken = async () => {
            try {
                const response = await fetch(
                    `${API_URL}/auth/student/verify-email?token=${encodeURIComponent(token.trim())}`
                );
                const data = await response.json();

                if (!isMounted) return;

                if (response.ok && data.success) {
                    setStatus("success");
                    setMessage(data.message || "Your email has been verified successfully. You can now sign in.");
                } else {
                    setStatus("error");
                    setMessage(data.message || "Verification link is invalid or has expired.");
                }
            } catch (err) {
                if (!isMounted) return;
                setStatus("error");
                setMessage("Unable to connect to the verification server. Please try again later.");
            }
        };

        verifyToken();

        return () => {
            isMounted = false;
        };
    }, [searchParams]);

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

            <section className="admin-login-card" style={{ textAlign: "center" }}>
                <div
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "56px",
                        height: "56px",
                        borderRadius: "14px",
                        background: "linear-gradient(135deg, #4f46e5, #4338ca)",
                        color: "#ffffff",
                        marginBottom: "16px"
                    }}
                >
                    <FlaskConical size={28} />
                </div>

                <h1 style={{ marginBottom: "8px" }}>RecordX</h1>
                <p style={{ marginBottom: "24px" }}>Account Email Verification</p>

                {status === "loading" && (
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: "16px",
                            padding: "24px 0"
                        }}
                    >
                        <Loader2
                            size={36}
                            style={{
                                color: "#4f46e5",
                                animation: "spin 1s linear infinite"
                            }}
                        />
                        <p style={{ color: "var(--text-secondary, #64748b)", margin: 0, fontSize: "14px" }}>
                            {message}
                        </p>
                    </div>
                )}

                {status === "success" && (
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: "16px",
                            padding: "16px 0"
                        }}
                    >
                        <CheckCircle2 size={48} style={{ color: "#16a34a" }} />
                        <div
                            style={{
                                padding: "12px 16px",
                                borderRadius: "10px",
                                background: "#f0fdf4",
                                border: "1px solid #bbf7d0",
                                color: "#166534",
                                fontSize: "14px",
                                lineHeight: 1.5,
                                width: "100%",
                                boxSizing: "border-box"
                            }}
                        >
                            {message}
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate("/")}
                            style={{
                                width: "100%",
                                minHeight: "46px",
                                marginTop: "8px",
                                padding: "12px 18px",
                                border: "none",
                                borderRadius: "10px",
                                background: "linear-gradient(135deg, #4f46e5, #4338ca)",
                                color: "#ffffff",
                                fontSize: "14px",
                                fontWeight: "700",
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "8px"
                            }}
                        >
                            <span>Proceed to Sign In</span>
                        </button>
                    </div>
                )}

                {status === "error" && (
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: "16px",
                            padding: "16px 0"
                        }}
                    >
                        <XCircle size={48} style={{ color: "#dc2626" }} />
                        <div
                            style={{
                                padding: "12px 16px",
                                borderRadius: "10px",
                                background: "#fef2f2",
                                border: "1px solid #fecaca",
                                color: "#b91c1c",
                                fontSize: "14px",
                                lineHeight: 1.5,
                                width: "100%",
                                boxSizing: "border-box"
                            }}
                        >
                            {message}
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate("/")}
                            style={{
                                width: "100%",
                                minHeight: "46px",
                                marginTop: "8px",
                                padding: "12px 18px",
                                border: "none",
                                borderRadius: "10px",
                                background: "linear-gradient(135deg, #4f46e5, #4338ca)",
                                color: "#ffffff",
                                fontSize: "14px",
                                fontWeight: "700",
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "8px"
                            }}
                        >
                            <ArrowLeft size={16} />
                            <span>Back to Login</span>
                        </button>
                    </div>
                )}
            </section>
        </main>
    );
}

export default VerifyEmailPage;
