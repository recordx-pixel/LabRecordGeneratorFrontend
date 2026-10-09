import React from "react";

export function SubjectSkeleton() {
    return (
        <div className="skeleton-card">
            <div className="skeleton skeleton-title"></div>
            <div className="skeleton skeleton-text"></div>
            <div className="skeleton skeleton-badge"></div>
        </div>
    );
}

export function ExperimentSkeleton() {
    return (
        <div className="skeleton-card experiment-skeleton">
            <div className="skeleton-row">
                <div className="skeleton skeleton-badge"></div>
                <div className="skeleton skeleton-title"></div>
            </div>
            <div className="skeleton skeleton-text short"></div>
            <div className="skeleton skeleton-button"></div>
        </div>
    );
}
