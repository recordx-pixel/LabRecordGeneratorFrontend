import React from "react";
import { Check } from "lucide-react";

/**
 * Horizontal academic workflow progress stepper for the student portal.
 * Never relies on color alone — pairs step numbers, check icons, and text status.
 */
export default function WorkflowStepper({ steps = [] }) {
    if (!steps.length) return null;

    return (
        <nav className="workflow-stepper" aria-label="Record generation progress">
            <ol className="workflow-stepper-list">
                {steps.map((step, index) => {
                    const state = step.status; // "complete" | "current" | "upcoming"
                    return (
                        <li
                            key={step.id || step.label}
                            className={`workflow-step workflow-step-${state}`}
                            aria-current={state === "current" ? "step" : undefined}
                        >
                            <button
                                type="button"
                                className="workflow-step-btn"
                                onClick={step.onClick}
                                disabled={step.disabled || !step.onClick}
                            >
                                <span className="workflow-step-marker" aria-hidden="true">
                                    {state === "complete" ? <Check size={13} strokeWidth={2.5} /> : index + 1}
                                </span>
                                <span className="workflow-step-copy">
                                    <span className="workflow-step-label">{step.label}</span>
                                    <span className="workflow-step-meta">
                                        {step.meta ||
                                            (state === "complete"
                                                ? "Done"
                                                : state === "current"
                                                  ? "In progress"
                                                  : "Pending")}
                                    </span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
