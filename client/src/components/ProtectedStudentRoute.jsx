import React from "react";
import { Navigate, Outlet } from "react-router-dom";

function ProtectedStudentRoute() {
    const token = localStorage.getItem("recordx_student_token");

    if (!token) {
        return <Navigate to="/" replace />;
    }

    return <Outlet />;
}

export default ProtectedStudentRoute;
