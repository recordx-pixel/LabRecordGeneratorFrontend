import { useEffect, useRef } from "react";

const FOCUSABLE_SELECTOR = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
].join(", ");

/**
 * Manages modal accessibility:
 * - Saves and restores focus to the trigger element when closed
 * - Moves focus into the dialog on open
 * - Traps Tab / Shift+Tab inside the dialog
 * - Closes on Escape (unless disabled)
 * - Locks body scroll while open
 *
 * Uses refs for onClose/disabled so typing inside modal inputs never re-triggers focus placement.
 */
export default function useDialogFocus(isOpen, onClose, { disabled = false } = {}) {
    const dialogRef = useRef(null);
    const previousFocusRef = useRef(null);
    const onCloseRef = useRef(onClose);
    const disabledRef = useRef(disabled);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        disabledRef.current = disabled;
    }, [disabled]);

    useEffect(() => {
        if (!isOpen) return;

        previousFocusRef.current = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const timer = requestAnimationFrame(() => {
            const container = dialogRef.current;
            if (!container) return;
            if (container.contains(document.activeElement)) return;
            const autoFocusTarget = container.querySelector("[data-autofocus]");
            const firstFocusable = container.querySelector(FOCUSABLE_SELECTOR);
            (autoFocusTarget || firstFocusable || container).focus();
        });

        const handleKeyDown = (event) => {
            if (event.key === "Escape" && !disabledRef.current && onCloseRef.current) {
                event.preventDefault();
                onCloseRef.current();
                return;
            }

            if (event.key !== "Tab") return;
            const container = dialogRef.current;
            if (!container) return;

            const focusable = Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
                (el) => el.offsetParent !== null || el === document.activeElement
            );
            if (focusable.length === 0) {
                event.preventDefault();
                return;
            }

            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            cancelAnimationFrame(timer);
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
            const prev = previousFocusRef.current;
            if (prev && typeof prev.focus === "function" && document.contains(prev)) {
                prev.focus();
            }
        };
    }, [isOpen]);

    return dialogRef;
}
