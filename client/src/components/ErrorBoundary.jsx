import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error("ErrorBoundary caught an error:", error, errorInfo);
    }

    handleReload = () => {
        this.setState({ hasError: false, error: null });
        window.location.reload();
    };

    render() {
        if (this.state.hasError) {
            return (
                <div style={{
                    minHeight: "100vh",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "2rem",
                    backgroundColor: "var(--bg-app, #f8fafc)",
                    color: "var(--text-main, #0f172a)",
                    fontFamily: "var(--font-sans, sans-serif)"
                }}>
                    <div style={{
                        maxWidth: "500px",
                        width: "100%",
                        backgroundColor: "var(--bg-surface, #ffffff)",
                        border: "1.5px solid var(--border-color, #e2e8f0)",
                        borderRadius: "16px",
                        padding: "2rem",
                        textAlign: "center",
                        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1)"
                    }}>
                        <div style={{
                            width: "56px",
                            height: "56px",
                            borderRadius: "50%",
                            backgroundColor: "var(--danger-bg, #fef2f2)",
                            color: "var(--danger, #ef4444)",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            marginBottom: "1rem"
                        }}>
                            <AlertTriangle size={28} />
                        </div>
                        <h2 style={{ fontSize: "1.25rem", fontWeight: "700", marginBottom: "0.5rem" }}>
                            Something went wrong
                        </h2>
                        <p style={{ fontSize: "0.875rem", color: "var(--text-muted, #64748b)", marginBottom: "1.5rem" }}>
                            {this.state.error?.message || "An unexpected error occurred while rendering the page."}
                        </p>
                        <button
                            type="button"
                            onClick={this.handleReload}
                            className="btn btn-primary btn-md"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.5rem",
                                padding: "0.65rem 1.25rem",
                                borderRadius: "10px",
                                cursor: "pointer"
                            }}
                        >
                            <RefreshCw size={16} />
                            <span>Reload Page</span>
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
