import React from "react";
import { BookOpen, ChevronRight } from "lucide-react";

export default function SubjectCard({ subject, isSelected, onSelect }) {
    return (
        <div
            className={`subject-card ${isSelected ? "selected" : ""}`}
            onClick={() => onSelect(subject)}
        >
            <div className="subject-card-header">
                <span className="subject-code-badge">{subject.subjectCode}</span>
                <ChevronRight className="chevron-icon" size={16} />
            </div>
            <h3 className="subject-title">{subject.subjectName}</h3>
            <div className="subject-card-footer">
                <BookOpen size={14} />
                <span>Subject Configuration</span>
            </div>
        </div>
    );
}
