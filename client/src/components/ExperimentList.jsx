import React, { useState } from "react";
import ExperimentCard from "./ExperimentCard";
import ExperimentForm from "./ExperimentForm";
import { ExperimentSkeleton } from "./LoadingSkeleton";
import EmptyState from "./EmptyState";
import { Plus, FlaskConical, BookOpen } from "lucide-react";

export default function ExperimentList({
    selectedSubject,
    experiments,
    isLoading,
    onAddExperiment,
    onUpdateExperiment,
    onDeleteExperiment,
    editingExperiment,
    setEditingExperiment
}) {
    const [showForm, setShowForm] = useState(false);

    if (!selectedSubject) {
        return (
            <div className="experiments-section">
                <EmptyState
                    icon={BookOpen}
                    title="No subject selected"
                    description="Please select a subject from the list to view or configure its laboratory experiments."
                />
            </div>
        );
    }

    const isFormOpen = showForm || Boolean(editingExperiment);

    const handleFormSubmit = async (formData) => {
        if (editingExperiment) {
            await onUpdateExperiment(editingExperiment._id, formData);
            setEditingExperiment(null);
        } else {
            await onAddExperiment(formData);
            setShowForm(false);
        }
    };

    const handleCancelForm = () => {
        setShowForm(false);
        setEditingExperiment(null);
    };

    const handleStartAdd = () => {
        setEditingExperiment(null);
        setShowForm(true);
    };

    return (
        <div className="experiments-section">
            <div className="subject-banner">
                <div className="subject-banner-info">
                    <span className="subject-code-tag">{selectedSubject.subjectCode}</span>
                    <h2 className="subject-banner-title">{selectedSubject.subjectName}</h2>
                    <span className="experiments-count-badge">
                        <FlaskConical size={14} />
                        {experiments.length} {experiments.length === 1 ? "Experiment" : "Experiments"}
                    </span>
                </div>

                {!isFormOpen && (
                    <button className="btn btn-primary btn-md" onClick={handleStartAdd}>
                        <Plus size={16} />
                        <span>Add Experiment</span>
                    </button>
                )}
            </div>

            {isFormOpen && (
                <div className="form-container">
                    <ExperimentForm
                        editingExperiment={editingExperiment}
                        onSubmit={handleFormSubmit}
                        onCancel={handleCancelForm}
                        isLoading={isLoading}
                    />
                </div>
            )}

            {isLoading && !experiments.length ? (
                <div className="experiments-grid">
                    <ExperimentSkeleton />
                    <ExperimentSkeleton />
                </div>
            ) : experiments.length === 0 ? (
                <EmptyState
                    icon={FlaskConical}
                    title="No experiments yet"
                    description="Start configuring the laboratory by adding your first experiment."
                    actionLabel="Add Experiment"
                    onAction={handleStartAdd}
                />
            ) : (
                <div className="experiments-grid">
                    {experiments.map((exp) => (
                        <ExperimentCard
                            key={exp._id}
                            experiment={exp}
                            onEdit={(item) => {
                                setEditingExperiment(item);
                                setShowForm(true);
                            }}
                            onDelete={onDeleteExperiment}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
