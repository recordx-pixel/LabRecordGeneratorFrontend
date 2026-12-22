import React from "react";

export function SubjectSkeleton() {
    return (
        <div className="skeleton-row-block" aria-hidden="true">
            <div className="skeleton skeleton-cell skeleton-w-code" />
            <div className="skeleton skeleton-cell skeleton-w-title" />
            <div className="skeleton skeleton-cell skeleton-w-actions" />
        </div>
    );
}

export function ExperimentSkeleton() {
    return (
        <div className="skeleton-row-block" aria-hidden="true">
            <div className="skeleton skeleton-cell skeleton-w-num" />
            <div className="skeleton skeleton-cell skeleton-w-title-lg" />
            <div className="skeleton skeleton-cell skeleton-w-repo" />
            <div className="skeleton skeleton-cell skeleton-w-actions-sm" />
        </div>
    );
}
