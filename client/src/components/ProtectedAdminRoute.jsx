import React from "react";
import { Navigate, Outlet } from "react-router-dom";

function ProtectedAdminRoute() {
    const token = localStorage.getItem("recordx_admin_token");

    if (!token) {
        return <Navigate to="/admin/login" replace />;
    }

    return <Outlet />;
}

export default ProtectedAdminRoute;
