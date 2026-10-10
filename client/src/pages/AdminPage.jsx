import React, { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import SubjectList from "../components/SubjectList";
import ExperimentList from "../components/ExperimentList";
import SubjectFormModal from "../components/SubjectFormModal";
import DeleteConfirmation from "../components/DeleteConfirmation";
import Toast from "../components/Toast";
import * as api from "../services/api";

export default function AdminPage() {
    const [activeTab, setActiveTab] = useState("subjects");
    const [subjects, setSubjects] = useState([]);
    const [selectedSubject, setSelectedSubject] = useState(null);
    const [experiments, setExperiments] = useState([]);

    const [loadingSubjects, setLoadingSubjects] = useState(false);
    const [loadingExperiments, setLoadingExperiments] = useState(false);
    const [isAddingSubject, setIsAddingSubject] = useState(false);
    const [showSubjectModal, setShowSubjectModal] = useState(false);

    const [editingExperiment, setEditingExperiment] = useState(null);
    const [deletingExperiment, setDeletingExperiment] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [toast, setToast] = useState({ type: "", message: "" });

    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => {
            setToast({ type: "", message: "" });
        }, 4000);
    };

    const fetchSubjects = async () => {
        try {
            setLoadingSubjects(true);
            const data = await api.getSubjects();
            setSubjects(data || []);
            if (data && data.length > 0 && !selectedSubject) {
                setSelectedSubject(data[0]);
                loadExperiments(data[0]._id);
            }
        } catch (error) {
            console.error("Failed to fetch subjects:", error);
            showToast("error", error.message || "Failed to load subjects");
        } finally {
            setLoadingSubjects(false);
        }
    };

    const loadExperiments = async (subjectId) => {
        try {
            setLoadingExperiments(true);
            const data = await api.getExperiments(subjectId);
            setExperiments(data || []);
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to load experiments");
        } finally {
            setLoadingExperiments(false);
        }
    };

    useEffect(() => {
        fetchSubjects();
    }, []);

    const handleSelectSubject = (subject) => {
        setSelectedSubject(subject);
        setEditingExperiment(null);
        if (subject && subject._id) {
            loadExperiments(subject._id);
        }
    };

    const handleAddSubjectSubmit = async (subjectData) => {
        try {
            setIsAddingSubject(true);
            await api.createSubject(subjectData);
            showToast("success", "Subject created successfully");
            await fetchSubjects();
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to create subject");
            throw error;
        } finally {
            setIsAddingSubject(false);
        }
    };

    const handleAddExperimentSubmit = async (experimentData) => {
        if (!selectedSubject) return;
        try {
            await api.createExperiment(selectedSubject._id, experimentData);
            showToast("success", "Experiment created successfully");
            await loadExperiments(selectedSubject._id);
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to create experiment");
            throw error;
        }
    };

    const handleUpdateExperimentSubmit = async (experimentId, experimentData) => {
        if (!selectedSubject) return;
        try {
            await api.updateExperiment(experimentId, experimentData);
            showToast("success", "Experiment updated successfully");
            await loadExperiments(selectedSubject._id);
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to update experiment");
            throw error;
        }
    };

    const handleDeleteConfirm = async () => {
        if (!deletingExperiment || !selectedSubject) return;
        try {
            setIsDeleting(true);
            await api.deleteExperiment(deletingExperiment._id);
            showToast("success", "Experiment deleted successfully");
            setDeletingExperiment(null);
            await loadExperiments(selectedSubject._id);
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to delete experiment");
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className="app-container">
            <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

            <div className="app-main-wrapper">
                <Header />

                <main className="app-content">
                    <div className="admin-page-container">
                        {toast.message && (
                            <Toast
                                type={toast.type}
                                message={toast.message}
                                onClose={() => setToast({ type: "", message: "" })}
                            />
                        )}

                        <div className="admin-layout-grid">
                            <div className="admin-sidebar-col">
                                <SubjectList
                                    subjects={subjects}
                                    selectedSubject={selectedSubject}
                                    onSelectSubject={handleSelectSubject}
                                    onOpenAddSubject={() => setShowSubjectModal(true)}
                                    isLoading={loadingSubjects}
                                />
                            </div>

                            <div className="admin-main-col">
                                <ExperimentList
                                    selectedSubject={selectedSubject}
                                    experiments={experiments}
                                    isLoading={loadingExperiments}
                                    onAddExperiment={handleAddExperimentSubmit}
                                    onUpdateExperiment={handleUpdateExperimentSubmit}
                                    onDeleteExperiment={(exp) => setDeletingExperiment(exp)}
                                    editingExperiment={editingExperiment}
                                    setEditingExperiment={setEditingExperiment}
                                />
                            </div>
                        </div>

                        <SubjectFormModal
                            isOpen={showSubjectModal}
                            onClose={() => setShowSubjectModal(false)}
                            onSubmit={handleAddSubjectSubmit}
                            isLoading={isAddingSubject}
                        />

                        <DeleteConfirmation
                            isOpen={Boolean(deletingExperiment)}
                            experimentTitle={deletingExperiment?.experimentTitle}
                            onConfirm={handleDeleteConfirm}
                            onCancel={() => setDeletingExperiment(null)}
                            isDeleting={isDeleting}
                        />
                    </div>
                </main>
            </div>
        </div>
    );
}
