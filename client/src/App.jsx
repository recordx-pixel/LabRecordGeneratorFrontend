
import React from "react";
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import AdminPage from "./pages/AdminPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import StudentPage from "./pages/StudentPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import ProtectedAdminRoute from "./components/ProtectedAdminRoute";
import ProtectedStudentRoute from "./components/ProtectedStudentRoute";

import { ThemeProvider } from "./context/ThemeContext";
import ErrorBoundary from "./components/ErrorBoundary";

function App() {
    return (
        <ErrorBoundary>
            <ThemeProvider>
                <BrowserRouter>
                    <Routes>
                        {/* Login page appears first */}
                        <Route
                            path="/"
                            element={<AdminLoginPage />}
                        />

                        {/* Keep the old login URL working */}
                        <Route
                            path="/admin/login"
                            element={<AdminLoginPage />}
                        />

                        {/* Email verification endpoint for students */}
                        <Route
                            path="/verify-email"
                            element={<VerifyEmailPage />}
                        />

                        {/* Protected student record portal */}
                        <Route element={<ProtectedStudentRoute />}>
                            <Route
                                path="/student"
                                element={<StudentPage />}
                            />
                        </Route>

                        {/* Protected admin dashboard */}
                        <Route element={<ProtectedAdminRoute />}>
                            <Route
                                path="/admin"
                                element={<AdminPage />}
                            />
                        </Route>

                        {/* Unknown routes go to login */}
                        <Route
                            path="*"
                            element={<Navigate to="/" replace />}
                        />
                    </Routes>
                </BrowserRouter>
            </ThemeProvider>
        </ErrorBoundary>
    );
}

export default App;
