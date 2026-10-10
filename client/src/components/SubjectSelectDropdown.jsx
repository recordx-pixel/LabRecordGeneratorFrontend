import React, { useState, useRef, useEffect } from "react";
import { BookOpen, ChevronDown, Check, Search, X } from "lucide-react";

export default function SubjectSelectDropdown({
    subjects = [],
    selectedSubjectId = "",
    onSelectSubject,
    isLoading = false
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const dropdownRef = useRef(null);

    const selectedSubject = subjects.find((s) => s._id === selectedSubjectId);

    // Close on outside click
    useEffect(() => {
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Close on Escape key
    useEffect(() => {
        function handleKeyDown(event) {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
        }
        if (isOpen) {
            document.addEventListener("keydown", handleKeyDown);
            return () => document.removeEventListener("keydown", handleKeyDown);
        }
    }, [isOpen]);

    const filteredSubjects = subjects.filter((sub) => {
        const query = searchQuery.toLowerCase().trim();
        if (!query) return true;
        return (
            (sub.subjectCode && sub.subjectCode.toLowerCase().includes(query)) ||
            (sub.subjectName && sub.subjectName.toLowerCase().includes(query))
        );
    });

    const handleSelect = (sub) => {
        onSelectSubject(sub);
        setIsOpen(false);
        setSearchQuery("");
    };

    const handleClear = (e) => {
        e.stopPropagation();
        onSelectSubject(null);
        setSearchQuery("");
    };

    return (
        <div className="custom-select-wrapper" ref={dropdownRef}>
            {/* Dropdown Trigger Button */}
            <div
                className={`custom-select-trigger ${isOpen ? "active" : ""} ${selectedSubject ? "has-selection" : ""}`}
                onClick={() => setIsOpen(!isOpen)}
                role="combobox"
                aria-expanded={isOpen}
                aria-haspopup="listbox"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setIsOpen(!isOpen);
                    }
                }}
            >
                <div className="trigger-left">
                    <div className="trigger-icon-wrap">
                        <BookOpen size={16} className="trigger-icon" />
                    </div>

                    {selectedSubject ? (
                        <div className="trigger-selection">
                            <span className="trigger-code-badge">{selectedSubject.subjectCode}</span>
                            <span className="trigger-name">{selectedSubject.subjectName}</span>
                        </div>
                    ) : (
                        <span className="trigger-placeholder">
                            {isLoading ? "Loading Subjects from Catalog..." : "— Choose Subject from Catalog —"}
                        </span>
                    )}
                </div>

                <div className="trigger-right">
                    {selectedSubject && (
                        <button
                            type="button"
                            className="btn-clear-selection"
                            onClick={handleClear}
                            title="Clear selection"
                            aria-label="Clear selection"
                        >
                            <X size={14} />
                        </button>
                    )}
                    <ChevronDown size={18} className={`trigger-chevron ${isOpen ? "rotate" : ""}`} />
                </div>
            </div>

            {/* Dropdown Menu Popover */}
            {isOpen && (
                <div className="custom-select-menu" role="listbox">
                    {/* Search filter inside dropdown */}
                    <div className="select-search-box">
                        <Search size={15} className="search-box-icon" />
                        <input
                            type="text"
                            className="select-search-input"
                            placeholder="Filter by code or subject name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            autoFocus
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                className="btn-clear-search"
                                onClick={() => setSearchQuery("")}
                                title="Clear search"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    {/* Options list */}
                    <div className="select-options-list">
                        {isLoading && subjects.length === 0 ? (
                            <div className="select-empty-msg">Loading course catalog...</div>
                        ) : filteredSubjects.length === 0 ? (
                            <div className="select-empty-msg">
                                {searchQuery ? `No subjects match "${searchQuery}"` : "No subjects available in catalog."}
                            </div>
                        ) : (
                            filteredSubjects.map((sub) => {
                                const isSelected = sub._id === selectedSubjectId;
                                return (
                                    <div
                                        key={sub._id}
                                        className={`custom-select-option ${isSelected ? "selected" : ""}`}
                                        onClick={() => handleSelect(sub)}
                                        role="option"
                                        aria-selected={isSelected}
                                    >
                                        <div className="option-info">
                                            <span className="option-code-pill">{sub.subjectCode}</span>
                                            <span className="option-name">{sub.subjectName}</span>
                                        </div>
                                        {isSelected && (
                                            <div className="option-check-wrap">
                                                <Check size={16} className="option-check-icon" />
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Bottom catalog footer note */}
                    <div className="select-menu-footer">
                        <span>{filteredSubjects.length} of {subjects.length} subjects</span>
                    </div>
                </div>
            )}
        </div>
    );
}
