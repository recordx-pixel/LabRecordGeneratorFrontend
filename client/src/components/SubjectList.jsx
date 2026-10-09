import React from "react";
import SubjectCard from "./SubjectCard";
import { SubjectSkeleton } from "./LoadingSkeleton";
import EmptyState from "./EmptyState";
import { Plus, BookOpen } from "lucide-react";

export default function SubjectList({
    subjects,
    selectedSubject,
    onSelectSubject,
    onOpenAddSubject,
    isLoading
}) {
    return (
        <div className="subjects-section">
            <div className="section-header">
                <div>
                    <h3 className="section-title">Subjects</h3>
                    <p className="section-subtitle">Select a subject to view or manage experiments</p>
                </div>
                <button className="btn btn-primary btn-sm" onClick={onOpenAddSubject}>
                    <Plus size={16} />
                    <span>Add Subject</span>
                </button>
            </div>

            {isLoading ? (
                <div className="subjects-grid">
                    <SubjectSkeleton />
                    <SubjectSkeleton />
                    <SubjectSkeleton />
                </div>
            ) : subjects.length === 0 ? (
                <EmptyState
                    icon={BookOpen}
                    title="No subjects configured"
                    description="Create your first subject to start configuring laboratory records."
                    actionLabel="Add Subject"
                    onAction={onOpenAddSubject}
                />
            ) : (
                <div className="subjects-grid">
                    {subjects.map((subject) => (
                        <SubjectCard
                            key={subject._id}
                            subject={subject}
                            isSelected={selectedSubject?._id === subject._id}
                            onSelect={onSelectSubject}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
