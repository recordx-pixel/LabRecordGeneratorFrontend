import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AdminPage from "./pages/AdminPage";
import StudentPage from "./pages/StudentPage";
import { ThemeProvider } from "./context/ThemeContext";
import ErrorBoundary from "./components/ErrorBoundary";

function App() {
    return (
        <ErrorBoundary>
            <ThemeProvider>
                <BrowserRouter>
                    <Routes>
                        {/* Route 1: Student Record Portal (Root path) */}
                        <Route path="/" element={<StudentPage />} />

                        {/* Route 2: Admin Dashboard (Management path) */}
                        <Route path="/admin" element={<AdminPage />} />

                        {/* Route 3: Unknown routes redirect to Student UI */}
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </BrowserRouter>
            </ThemeProvider>
        </ErrorBoundary>
    );
}

export default App;