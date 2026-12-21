import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, XCircle, Loader2, ArrowLeft, FlaskConical } from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";
import { verifyEmail } from "../services/api";
import "./AdminLoginPage.css";

function VerifyEmailPage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const token = (searchParams.get("token") || "").trim();
    const [status, setStatus] = useState(token ? "loading" : "error"); // "loading" | "success" | "error"
    const [message, setMessage] = useState(
        token
            ? "Confirming your email verification token..."
            : "No verification token was found in this link. Please use the exact link sent to your email."
    );

    useEffect(() => {
        if (!token) return;

        let isMounted = true;

        const runVerification = async () => {
            try {
                const data = await verifyEmail(token);
                if (!isMounted) return;
                setStatus("success");
                setMessage(
                    data.message ||
                        "Your email address has been verified. You can now sign in to RecordX."
                );
            } catch (err) {
                if (!isMounted) return;
                setStatus("error");
                setMessage(
                    err.message ||
                        "This verification link is invalid or has expired."
                );
            }
        };

        runVerification();

        return () => {
            isMounted = false;
        };
    }, [token]);

    return (
        <main className="verify-page">
            <div className="auth-topbar">
                <ThemeToggle />
            </div>

            <div className="verify-center">
                <section className="verify-card" aria-live="polite">
                    <div className="verify-brand-row">
                        <div className="brand-logo-light" aria-hidden="true">
                            <FlaskConical size={18} />
                        </div>
                        <span>RecordX</span>
                    </div>

                    {status === "loading" && (
                        <>
                            <div className="verify-status-icon loading" aria-hidden="true">
                                <Loader2 size={24} className="animate-spin" />
                            </div>
                            <h1>Verifying your email</h1>
                            <p className="verify-message">{message}</p>
                            <div className="verify-hint">
                                Please keep this tab open while we confirm your student account with the server.
                            </div>
                        </>
                    )}

                    {status === "success" && (
                        <>
                            <div className="verify-status-icon success" aria-hidden="true">
                                <CheckCircle2 size={26} />
                            </div>
                            <h1>Email verified</h1>
                            <p className="verify-message">{message}</p>
                            <div className="verify-hint">
                                Use your registered email address and password on the sign-in page to access your laboratory record workspace.
                            </div>
                            <button
                                type="button"
                                className="btn btn-primary btn-lg"
                                style={{ width: "100%" }}
                                onClick={() => navigate("/")}
                            >
                                <span>Proceed to Sign In</span>
                            </button>
                        </>
                    )}

                    {status === "error" && (
                        <>
                            <div className="verify-status-icon error" aria-hidden="true">
                                <XCircle size={26} />
                            </div>
                            <h1>Verification failed</h1>
                            <p className="verify-message">{message}</p>
                            <div className="verify-hint">
                                If your link expired, check whether you already verified your account by trying to sign in, or register again using the same details.
                            </div>
                            <button
                                type="button"
                                className="btn btn-primary btn-lg"
                                style={{ width: "100%" }}
                                onClick={() => navigate("/")}
                            >
                                <ArrowLeft size={16} />
                                <span>Back to Sign In</span>
                            </button>
                        </>
                    )}
                </section>
            </div>
        </main>
    );
}

export default VerifyEmailPage;
