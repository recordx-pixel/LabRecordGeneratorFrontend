import React, { useEffect, useState } from "react";
import { BookOpen, FlaskConical, Bug, BookPlus } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import SubjectList from "../components/SubjectList";
import ExperimentList from "../components/ExperimentList";
import BugReportList from "../components/BugReportList";
import SubjectRequestList from "../components/SubjectRequestList";
import AdminRecordGenerator from "../components/AdminRecordGenerator";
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

    const [subjectRequests, setSubjectRequests] = useState([]);
    const [requestCounts, setRequestCounts] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
    const [loadingRequests, setLoadingRequests] = useState(false);
    const [deletingSubjectRequest, setDeletingSubjectRequest] = useState(null);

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

    const fetchSubjectRequests = async () => {
        try {
            setLoadingRequests(true);
            const data = await api.getAdminSubjectRequests("all");
            setSubjectRequests(data.requests);
            setRequestCounts(data.counts);
        } catch (error) {
            console.error("Failed to fetch subject requests:", error);
            showToast("error", error.message || "Failed to load subject requests.");
        } finally {
            setLoadingRequests(false);
        }
    };

    useEffect(() => {
        fetchSubjects();
        fetchBugReports();
        fetchSubjectRequests();
        const params = new URLSearchParams(window.location.search);
        const ghStatus = params.get("github");
        if (ghStatus === "connected") {
            const acct = params.get("account");
            setActiveTab("generator");
            showToast("success", acct ? `Connected GitHub account @${acct}.` : "GitHub account connected.");
            window.history.replaceState({}, "", "/admin");
        } else if (ghStatus === "error") {
            setActiveTab("generator");
            showToast("error", "Unable to connect GitHub account.");
            window.history.replaceState({}, "", "/admin");
        }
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

    const handleReviewSubjectRequest = async (requestId, payload) => {
        try {
            const result = await api.reviewSubjectRequest(requestId, payload);
            const summary = result?.catalogSummary;
            if (summary) {
                showToast(
                    "success",
                    `Approved ${summary.subjectCode} (${summary.addedExperiments} experiment(s) added to catalog).`
                );
                await fetchSubjects();
            } else {
                showToast("success", result.message || "Subject request updated.");
            }
            await fetchSubjectRequests();
            return result;
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to update subject request.");
            return null;
        }
    };

    const handleDeleteSubjectRequestConfirm = async () => {
        if (!deletingSubjectRequest?._id) return;
        try {
            setIsDeleting(true);
            await api.deleteSubjectRequest(deletingSubjectRequest._id);
            showToast("success", "Subject request deleted.");
            setDeletingSubjectRequest(null);
            await fetchSubjectRequests();
        } catch (error) {
            console.error(error);
            showToast("error", error.message || "Failed to delete subject request.");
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
                pendingRequestCount={requestCounts.pending}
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
                              : activeTab === "generator"
                                ? "Record Generator"
                                : activeTab === "requests"
                                  ? "Subject Requests"
                                  : "Bug Reports"
                    }
                    subtitle={
                        activeTab === "bugs"
                            ? "Review, triage, and resolve issues reported by students."
                            : activeTab === "requests"
                              ? "Review student requests for new subjects, experiments, and GitHub links."
                              : activeTab === "generator"
                                ? "Generate, preview, and export student laboratory record PDFs using public GitHub accounts."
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
                                <BookPlus size={13} />
                                Pending Requests
                            </span>
                            <span className={`summary-value ${requestCounts.pending > 0 ? "warning" : "success"}`}>
                                {requestCounts.pending}
                            </span>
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
                    ) : activeTab === "generator" ? (
                        <AdminRecordGenerator
                            subjects={subjects}
                            showToast={showToast}
                        />
                    ) : activeTab === "requests" ? (
                        <SubjectRequestList
                            requests={subjectRequests}
                            counts={requestCounts}
                            isLoading={loadingRequests}
                            onRefresh={fetchSubjectRequests}
                            onReviewRequest={handleReviewSubjectRequest}
                            onDeleteRequest={(reqItem) => setDeletingSubjectRequest(reqItem)}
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

                    <DeleteConfirmation
                        isOpen={Boolean(deletingSubjectRequest)}
                        title="Delete Subject Request"
                        itemName={
                            deletingSubjectRequest
                                ? `${deletingSubjectRequest.subjectCode} — ${deletingSubjectRequest.subjectName}`
                                : ""
                        }
                        description="This student subject request will be permanently deleted."
                        confirmLabel="Delete Request"
                        onConfirm={handleDeleteSubjectRequestConfirm}
                        onCancel={() => setDeletingSubjectRequest(null)}
                        isDeleting={isDeleting}
                    />
                </main>
            </div>
        </div>
    );
}
