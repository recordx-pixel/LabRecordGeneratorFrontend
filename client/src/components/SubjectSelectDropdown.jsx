import React, { useState, useRef, useEffect } from "react";
import { BookOpen, ChevronDown, Check, Search, X } from "lucide-react";

export default function SubjectSelectDropdown({
    subjects = [],
    selectedSubjectId = "",
    onSelectSubject,
    isLoading = false,
    id = "subject-catalog-combobox",
    labelledBy
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);
    const dropdownRef = useRef(null);
    const triggerRef = useRef(null);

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
        setActiveIndex(0);
        triggerRef.current?.focus();
    };

    const handleClear = (e) => {
        e.stopPropagation();
        onSelectSubject(null);
        setSearchQuery("");
        setActiveIndex(0);
    };

    const handleKeyDown = (e) => {
        if (!isOpen) {
            if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
                e.preventDefault();
                setIsOpen(true);
                setActiveIndex(0);
            }
            return;
        }

        if (e.key === "Escape") {
            e.preventDefault();
            setIsOpen(false);
            triggerRef.current?.focus();
        } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((prev) =>
                filteredSubjects.length === 0 ? 0 : (prev + 1) % filteredSubjects.length
            );
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((prev) =>
                filteredSubjects.length === 0
                    ? 0
                    : (prev - 1 + filteredSubjects.length) % filteredSubjects.length
            );
        } else if (e.key === "Enter" && filteredSubjects[activeIndex]) {
            e.preventDefault();
            handleSelect(filteredSubjects[activeIndex]);
        }
    };

    const listboxId = `${id}-listbox`;

    return (
        <div className="custom-select-wrapper" ref={dropdownRef} onKeyDown={handleKeyDown}>
            {/* Dropdown Trigger */}
            <div
                ref={triggerRef}
                id={id}
                className={`custom-select-trigger ${isOpen ? "active" : ""} ${selectedSubject ? "has-selection" : ""}`}
                onClick={() => {
                    setIsOpen((prev) => !prev);
                    setActiveIndex(0);
                }}
                role="combobox"
                aria-expanded={isOpen}
                aria-haspopup="listbox"
                aria-controls={listboxId}
                aria-labelledby={labelledBy}
                tabIndex={0}
            >
                <div className="trigger-left">
                    <div className="trigger-icon-wrap" aria-hidden="true">
                        <BookOpen size={16} className="trigger-icon" />
                    </div>

                    {selectedSubject ? (
                        <div className="trigger-selection">
                            <span className="trigger-code-badge">{selectedSubject.subjectCode}</span>
                            <span className="trigger-name">{selectedSubject.subjectName}</span>
                        </div>
                    ) : (
                        <span className="trigger-placeholder">
                            {isLoading ? "Loading subjects from catalog..." : "Choose subject from catalog"}
                        </span>
                    )}
                </div>

                <div className="trigger-right">
                    {selectedSubject && (
                        <button
                            type="button"
                            className="btn-clear-selection"
                            onClick={handleClear}
                            title="Clear selected subject"
                            aria-label="Clear selected subject"
                        >
                            <X size={14} />
                        </button>
                    )}
                    <ChevronDown
                        size={16}
                        className={`trigger-chevron ${isOpen ? "rotate" : ""}`}
                        aria-hidden="true"
                    />
                </div>
            </div>

            {/* Dropdown Menu Popover */}
            {isOpen && (
                <div className="custom-select-menu" id={listboxId} role="listbox">
                    <div className="select-search-box">
                        <Search size={14} className="search-box-icon" aria-hidden="true" />
                        <input
                            type="text"
                            className="select-search-input"
                            placeholder="Filter by code or subject name..."
                            aria-label="Filter subjects by code or name"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setActiveIndex(0);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            autoFocus
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                className="btn-clear-search"
                                onClick={() => {
                                    setSearchQuery("");
                                    setActiveIndex(0);
                                }}
                                aria-label="Clear subject filter"
                                title="Clear search"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    <div className="select-options-list">
                        {isLoading && subjects.length === 0 ? (
                            <div className="select-empty-msg">Loading course catalog...</div>
                        ) : filteredSubjects.length === 0 ? (
                            <div className="select-empty-msg">
                                {searchQuery
                                    ? `No subjects match "${searchQuery}"`
                                    : "No subjects available in catalog."}
                            </div>
                        ) : (
                            filteredSubjects.map((sub, idx) => {
                                const isSelected = sub._id === selectedSubjectId;
                                const isHighlighted = idx === activeIndex;
                                return (
                                    <div
                                        key={sub._id}
                                        className={`custom-select-option ${isSelected ? "selected" : ""} ${isHighlighted ? "highlighted" : ""}`}
                                        onClick={() => handleSelect(sub)}
                                        onMouseEnter={() => setActiveIndex(idx)}
                                        role="option"
                                        aria-selected={isSelected}
                                    >
                                        <div className="option-info">
                                            <span className="option-code-pill">{sub.subjectCode}</span>
                                            <span className="option-name">{sub.subjectName}</span>
                                        </div>
                                        {isSelected && (
                                            <div className="option-check-wrap" aria-hidden="true">
                                                <Check size={15} className="option-check-icon" />
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <div className="select-menu-footer tabular-nums">
                        <span>{filteredSubjects.length} of {subjects.length} subjects</span>
                    </div>
                </div>
            )}
        </div>
    );
}
