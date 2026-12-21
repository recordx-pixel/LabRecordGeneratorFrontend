import React from "react";

export function SubjectSkeleton() {
    return (
        <div className="skeleton-row-block" aria-hidden="true">
            <div className="skeleton skeleton-cell" style={{ width: "84px", height: "22px" }} />
            <div className="skeleton skeleton-cell" style={{ flex: 1, maxWidth: "280px" }} />
            <div className="skeleton skeleton-cell" style={{ width: "96px", marginLeft: "auto" }} />
        </div>
    );
}

export function ExperimentSkeleton() {
    return (
        <div className="skeleton-row-block" aria-hidden="true">
            <div className="skeleton skeleton-cell" style={{ width: "44px", height: "22px" }} />
            <div className="skeleton skeleton-cell" style={{ flex: 1, maxWidth: "320px" }} />
            <div className="skeleton skeleton-cell" style={{ width: "160px" }} />
            <div className="skeleton skeleton-cell" style={{ width: "72px", marginLeft: "auto" }} />
        </div>
    );
}
