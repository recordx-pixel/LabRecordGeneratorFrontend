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
                <div className="error-boundary-page">
                    <div className="error-boundary-card" role="alert">
                        <div className="error-boundary-icon" aria-hidden="true">
                            <AlertTriangle size={22} />
                        </div>
                        <h2>Something went wrong</h2>
                        <p>
                            {this.state.error?.message ||
                                "An unexpected error occurred while rendering this page."}
                        </p>
                        <button
                            type="button"
                            onClick={this.handleReload}
                            className="btn btn-primary btn-md"
                        >
                            <RefreshCw size={15} />
                            <span>Reload page</span>
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
