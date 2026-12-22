import React, { useEffect, useState } from "react";
import { BookOpen, FlaskConical, Bug } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import SubjectList from "../components/SubjectList";
import ExperimentList from "../components/ExperimentList";
import BugReportList from "../components/BugReportList";
import SubjectFormModal from "../components/SubjectFormModal";
import DeleteConfirmation from "../components/DeleteConfirmation";
import Toast from "../components/Toast";
import * as api from "../services/api";

export default function AdminPage() {
    const [activeTab, setActiveTab] = useState("subjects");
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const [subjects, setSubjects] = useState([]);
    const [selectedSubject, setSelectedSubject] = useState(null);
    const [experiments, setExperiments] = useState([]);

    const [loadingSubjects, setLoadingSubjects] = useState(false);
    const [loadingExperiments, setLoadingExperiments] = useState(false);
    const [isSavingSubject, setIsSavingSubject] = useState(false);

    const [showSubjectModal, setShowSubjectModal] = useState(false);
    const [editingSubject, setEditingSubject] = useState(null);
    const [deletingSubject, setDeletingSubject] = useState(null);

    const [editingExperiment, setEditingExperiment] = useState(null);
    const [deletingExperiment, setDeletingExperiment] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [bugReports, setBugReports] = useState([]);
    const [bugCounts, setBugCounts] = useState({ total: 0, open: 0, in_progress: 0, resolved: 0 });
    const [loadingBugs, setLoadingBugs] = useState(false);
    const [deletingBugReport, setDeletingBugReport] = useState(null);

    const [toast, setToast] = useState({ type: "", message: "" });

    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => {
            setToast({ type: "", message: "" });
        }, 4000);
    };

    const loadExperiments = async (subjectId) => {
        if (!subjectId) {
            setExperiments([]);
            return;
        }
        try {
            setLoadingExperiments(true);
            const data = await api.getExperiments(subjectId);
            setExperiments(data || []);
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to load experiments.");
        } finally {
            setLoadingExperiments(false);
        }
    };

    const fetchSubjects = async (preferredSubjectId = null) => {
        try {
            setLoadingSubjects(true);
            const data = (await api.getSubjects()) || [];
            setSubjects(data);

            const targetId = preferredSubjectId || selectedSubject?._id;
            const nextSelected =
                data.find((s) => s._id === targetId) || (data.length > 0 ? data[0] : null);

            setSelectedSubject(nextSelected);
            if (nextSelected?._id) {
                await loadExperiments(nextSelected._id);
            } else {
                setExperiments([]);
            }
        } catch (error) {
            console.error("Failed to fetch subjects:", error);
            showToast("error", error.message || "Failed to load subjects.");
        } finally {
            setLoadingSubjects(false);
        }
    };

    const fetchBugReports = async () => {
        try {
            setLoadingBugs(true);
            const data = await api.getBugReports("all");
            setBugReports(data.reports);
            setBugCounts(data.counts);
        } catch (error) {
            console.error("Failed to fetch bug reports:", error);
            showToast("error", error.message || "Failed to load bug reports.");
        } finally {
            setLoadingBugs(false);
        }
    };

    useEffect(() => {
        fetchSubjects();
        fetchBugReports();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSelectSubject = (subject) => {
        setSelectedSubject(subject);
        setEditingExperiment(null);
        if (subject && subject._id) {
            loadExperiments(subject._id);
        }
    };

    const handleOpenAddSubject = () => {
        setEditingSubject(null);
        setShowSubjectModal(true);
    };

    const handleOpenEditSubject = (subject) => {
        setEditingSubject(subject);
        setShowSubjectModal(true);
    };

    const handleSubjectModalSubmit = async (subjectData) => {
        try {
            setIsSavingSubject(true);
            if (editingSubject?._id) {
                const updated = await api.updateSubject(editingSubject._id, subjectData);
                showToast("success", "Subject updated successfully.");
                await fetchSubjects(updated?._id || editingSubject._id);
            } else {
                const created = await api.createSubject(subjectData);
                showToast("success", "Subject created successfully.");
                await fetchSubjects(created?._id);
            }
            setEditingSubject(null);
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to save subject.");
            throw error;
        } finally {
            setIsSavingSubject(false);
        }
    };

    const handleDeleteSubjectConfirm = async () => {
        if (!deletingSubject?._id) return;
        try {
            setIsDeleting(true);
            await api.deleteSubject(deletingSubject._id);
            showToast("success", "Subject deleted successfully.");
            const removedId = deletingSubject._id;
            setDeletingSubject(null);
            await fetchSubjects(selectedSubject?._id === removedId ? null : selectedSubject?._id);
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to delete subject.");
        } finally {
            setIsDeleting(false);
        }
    };

    const handleAddExperimentSubmit = async (experimentData) => {
        if (!selectedSubject) return;
        try {
            await api.createExperiment(selectedSubject._id, experimentData);
            showToast("success", "Experiment added successfully.");
            await loadExperiments(selectedSubject._id);
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to create experiment.");
            throw error;
        }
    };

    const handleUpdateExperimentSubmit = async (experimentId, experimentData) => {
        if (!selectedSubject) return;
        try {
            await api.updateExperiment(experimentId, experimentData);
            showToast("success", "Experiment updated successfully.");
            await loadExperiments(selectedSubject._id);
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to update experiment.");
            throw error;
        }
    };

    const handleDeleteExperimentConfirm = async () => {
        if (!deletingExperiment || !selectedSubject) return;
        try {
            setIsDeleting(true);
            await api.deleteExperiment(deletingExperiment._id);
            showToast("success", "Experiment deleted successfully.");
            setDeletingExperiment(null);
            await loadExperiments(selectedSubject._id);
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to delete experiment.");
        } finally {
            setIsDeleting(false);
        }
    };

    const handleUpdateBugReport = async (reportId, updates) => {
        try {
            const updated = await api.updateBugReport(reportId, updates);
            showToast("success", "Bug report updated.");
            await fetchBugReports();
            return updated;
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to update bug report.");
            return null;
        }
    };

    const handleDeleteBugReportConfirm = async () => {
        if (!deletingBugReport?._id) return;
        try {
            setIsDeleting(true);
            await api.deleteBugReport(deletingBugReport._id);
            showToast("success", "Bug report deleted.");
            setDeletingBugReport(null);
            await fetchBugReports();
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to delete bug report.");
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className="app-container">
            <a href="#admin-main-content" className="skip-link">
                Skip to main content
            </a>
            <Sidebar
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                subjectCount={subjects.length}
                experimentCount={experiments.length}
                openBugCount={bugCounts.open}
                isOpen={mobileMenuOpen}
                onClose={() => setMobileMenuOpen(false)}
            />

            <div className="app-main-wrapper">
                <Header
                    title={
                        activeTab === "subjects"
                            ? "Subjects Catalog"
                            : activeTab === "experiments"
                              ? "Experiments Manager"
                              : "Bug Reports"
                    }
                    subtitle={
                        activeTab === "bugs"
                            ? "Review, triage, and resolve issues reported by students."
                            : "Manage course subjects, experiment entries, and GitHub reference links."
                    }
                    onOpenMenu={() => setMobileMenuOpen(true)}
                />

                <main id="admin-main-content" className="app-content" tabIndex={-1}>
                    {toast.message && (
                        <Toast
                            type={toast.type}
                            message={toast.message}
                            onClose={() => setToast({ type: "", message: "" })}
                        />
                    )}

                    {/* Compact Overview Metrics */}
                    <section className="summary-strip" aria-label="Catalog summary">
                        <div className="summary-item">
                            <span className="summary-label">
                                <BookOpen size={13} />
                                Total Subjects
                            </span>
                            <span className="summary-value">{subjects.length}</span>
                        </div>
                        <div className="summary-item">
                            <span className="summary-label">
                                <BookOpen size={13} />
                                Active Subject
                            </span>
                            <span className="summary-value text-sm-val primary">
                                {selectedSubject?.subjectCode || "None"}
                            </span>
                        </div>
                        <div className="summary-item">
                            <span className="summary-label">
                                <FlaskConical size={13} />
                                Experiments
                            </span>
                            <span className="summary-value">{experiments.length}</span>
                        </div>
                        <div className="summary-item">
                            <span className="summary-label">
                                <Bug size={13} />
                                Open Bugs
                            </span>
                            <span className={`summary-value ${bugCounts.open > 0 ? "warning" : "success"}`}>
                                {bugCounts.open}
                            </span>
                        </div>
                    </section>

                    {activeTab === "subjects" ? (
                        <SubjectList
                            subjects={subjects}
                            selectedSubject={selectedSubject}
                            onSelectSubject={handleSelectSubject}
                            onOpenAddSubject={handleOpenAddSubject}
                            onEditSubject={handleOpenEditSubject}
                            onDeleteSubject={(subject) => setDeletingSubject(subject)}
                            onManageExperiments={() => setActiveTab("experiments")}
                            isLoading={loadingSubjects}
                        />
                    ) : activeTab === "experiments" ? (
                        <ExperimentList
                            subjects={subjects}
                            selectedSubject={selectedSubject}
                            onSelectSubject={handleSelectSubject}
                            experiments={experiments}
                            isLoading={loadingExperiments}
                            onAddExperiment={handleAddExperimentSubmit}
                            onUpdateExperiment={handleUpdateExperimentSubmit}
                            onDeleteExperiment={(exp) => setDeletingExperiment(exp)}
                            editingExperiment={editingExperiment}
                            setEditingExperiment={setEditingExperiment}
                        />
                    ) : (
                        <BugReportList
                            reports={bugReports}
                            counts={bugCounts}
                            isLoading={loadingBugs}
                            onRefresh={fetchBugReports}
                            onUpdateReport={handleUpdateBugReport}
                            onDeleteReport={(report) => setDeletingBugReport(report)}
                        />
                    )}

                    <SubjectFormModal
                        isOpen={showSubjectModal}
                        initialData={editingSubject}
                        onClose={() => {
                            setShowSubjectModal(false);
                            setEditingSubject(null);
                        }}
                        onSubmit={handleSubjectModalSubmit}
                        isLoading={isSavingSubject}
                    />

                    <DeleteConfirmation
                        isOpen={Boolean(deletingSubject)}
                        title="Delete Subject"
                        itemName={
                            deletingSubject
                                ? `${deletingSubject.subjectCode} — ${deletingSubject.subjectName}`
                                : ""
                        }
                        description="Removing this subject may affect its associated experiments. This action cannot be undone."
                        confirmLabel="Delete Subject"
                        onConfirm={handleDeleteSubjectConfirm}
                        onCancel={() => setDeletingSubject(null)}
                        isDeleting={isDeleting}
                    />

                    <DeleteConfirmation
                        isOpen={Boolean(deletingExperiment)}
                        title="Delete Experiment"
                        experimentTitle={deletingExperiment?.experimentTitle}
                        description="This experiment entry will be permanently deleted. This action cannot be undone."
                        confirmLabel="Delete Experiment"
                        onConfirm={handleDeleteExperimentConfirm}
                        onCancel={() => setDeletingExperiment(null)}
                        isDeleting={isDeleting}
                    />

                    <DeleteConfirmation
                        isOpen={Boolean(deletingBugReport)}
                        title="Delete Bug Report"
                        itemName={deletingBugReport?.title}
                        description="This bug report will be permanently removed from the admin console."
                        confirmLabel="Delete Report"
                        onConfirm={handleDeleteBugReportConfirm}
                        onCancel={() => setDeletingBugReport(null)}
                        isDeleting={isDeleting}
                    />
                </main>
            </div>
        </div>
    );
}
