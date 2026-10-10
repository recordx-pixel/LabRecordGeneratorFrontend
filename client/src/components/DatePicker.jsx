import React, { useRef } from "react";
import { Calendar } from "lucide-react";

/**
 * Converts various date string formats ("DD/MM/YYYY", "D/M/YYYY") into "YYYY-MM-DD"
 * required by HTML5 date inputs.
 */
export function toIsoDate(dateStr) {
    if (!dateStr) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

    const parts = String(dateStr).trim().split(/[/.-]/);
    if (parts.length === 3) {
        // [DD, MM, YYYY]
        if (parts[2].length === 4) {
            const day = parts[0].padStart(2, "0");
            const month = parts[1].padStart(2, "0");
            const year = parts[2];
            return `${year}-${month}-${day}`;
        }
        // [YYYY, MM, DD]
        if (parts[0].length === 4) {
            return `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
        }
    }

    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? "" : d.toISOString().split("T")[0];
}

/**
 * Converts ISO "YYYY-MM-DD" into academic standard "DD/MM/YYYY".
 */
export function toDisplayDate(isoStr) {
    if (!isoStr) return "";
    const parts = String(isoStr).trim().split("-");
    if (parts.length === 3 && parts[0].length === 4) {
        return `${parts[2].padStart(2, "0")}/${parts[1].padStart(2, "0")}/${parts[0]}`;
    }
    return isoStr;
}

export default function DatePicker({
    value = "",
    onChange,
    placeholder = "DD/MM/YYYY",
    className = "",
    ariaLabel = "Select experiment date",
    id,
    disabled = false
}) {
    const inputRef = useRef(null);
    const isoValue = toIsoDate(value);

    const handleOpenPicker = (e) => {
        if (disabled) return;
        if (inputRef.current) {
            if (typeof inputRef.current.showPicker === "function") {
                try {
                    inputRef.current.showPicker();
                } catch {
                    inputRef.current.focus();
                }
            } else {
                inputRef.current.focus();
            }
        }
    };

    const handleChange = (e) => {
        const iso = e.target.value;
        if (!iso) {
            onChange("");
            return;
        }
        const formatted = toDisplayDate(iso);
        onChange(formatted);
    };

    return (
        <div
            className={`date-picker-control ${className}`}
            onClick={handleOpenPicker}
            title="Click to select experiment date"
        >
            <div className="date-picker-icon-wrap">
                <Calendar size={13} className="date-picker-icon" />
            </div>
            <input
                ref={inputRef}
                id={id}
                type="date"
                className="date-picker-native-input"
                value={isoValue}
                onChange={handleChange}
                aria-label={ariaLabel}
                placeholder={placeholder}
                disabled={disabled}
            />
        </div>
    );
}
