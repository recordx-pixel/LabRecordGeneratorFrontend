import React, { useEffect, useState } from "react";
import { User, Save, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import * as api from "../services/api";

const EMPTY_PROFILE = {
    studentName: "",
    registerNumber: "",
    githubUsername: "",
    email: "",
    department: "",
    year: "",
    phone: ""
};

export default function StudentProfilePanel({ onProfileSaved }) {
    const [profile, setProfile] = useState(EMPTY_PROFILE);
    const [initialProfile, setInitialProfile] = useState(EMPTY_PROFILE);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        let cancelled = false;
        api.getMyStudentProfile()
            .then((student) => {
                if (cancelled || !student) return;
                const next = {
                    studentName: student.studentName || "",
                    registerNumber: student.registerNumber || "",
                    githubUsername: student.githubUsername || "",
                    email: student.email || "",
                    department: student.department || "",
                    year: student.year || "",
                    phone: student.phone || ""
                };
                setProfile(next);
                setInitialProfile(next);
                onProfileSaved?.(student);
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(err.message || "Unable to load your profile.");
                }
            })
            .finally(() => {
                if (!cancelled) setIsLoading(false);
            });

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleChange = (field, value) => {
        setProfile((prev) => ({ ...prev, [field]: value }));
        if (error) setError("");
        if (success) setSuccess("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSuccess("");

        if (!profile.studentName.trim()) {
            setError("Full name is required.");
            return;
        }

        setIsSaving(true);
        try {
            const response = await api.updateMyStudentProfile({
                studentName: profile.studentName.trim(),
                registerNumber: profile.registerNumber.trim(),
                githubUsername: profile.githubUsername.trim(),
                department: profile.department.trim(),
                year: profile.year.trim(),
                phone: profile.phone.trim()
            });

            const saved = response.student;
            const next = {
                studentName: saved.studentName || "",
                registerNumber: saved.registerNumber || "",
                githubUsername: saved.githubUsername || "",
                email: saved.email || profile.email,
                department: saved.department || "",
                year: saved.year || "",
                phone: saved.phone || ""
            };
            setProfile(next);
            setInitialProfile(next);
            setSuccess(response.message || "Student profile saved successfully.");
            onProfileSaved?.(saved);
        } catch (err) {
            setError(err.message || "Unable to save student profile.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <section id="student-profile-section" className="panel" aria-label="Student information">
            <div className="panel-header">
                <div className="panel-header-info">
                    <h3>
                        <User size={17} className="text-primary" />
                        <span>Student Information</span>
                    </h3>
                    <p>Keep your academic details up to date. Saved information auto-fills your lab records.</p>
                </div>
                {profile.email && (
                    <span className="badge badge-primary" title="Verified Google account email">
                        {profile.email}
                    </span>
                )}
            </div>

            <div className="panel-body">
                {error && (
                    <div className="form-error-banner" role="alert">
                        <AlertCircle size={15} />
                        <span>{error}</span>
                    </div>
                )}

                {success && (
                    <div className="form-error-banner fork-notice-success" role="status">
                        <CheckCircle2 size={15} />
                        <span>{success}</span>
                    </div>
                )}

                {isLoading ? (
                    <div className="text-muted meta-text-xs">Loading student information...</div>
                ) : (
                    <form onSubmit={handleSubmit} noValidate>
                        <div className="form-grid">
                            <div className="form-group">
                                <label htmlFor="profileStudentName">Full Name</label>
                                <input
                                    id="profileStudentName"
                                    type="text"
                                    className="form-control"
                                    value={profile.studentName}
                                    onChange={(e) => handleChange("studentName", e.target.value)}
                                    placeholder="Your full name"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="profileRegisterNumber">Register Number</label>
                                <input
                                    id="profileRegisterNumber"
                                    type="text"
                                    className="form-control tabular-nums"
                                    value={profile.registerNumber}
                                    onChange={(e) => handleChange("registerNumber", e.target.value)}
                                    placeholder="e.g. 212225240104"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="profileGithubUsername">GitHub Username</label>
                                <input
                                    id="profileGithubUsername"
                                    type="text"
                                    className="form-control"
                                    value={profile.githubUsername}
                                    onChange={(e) => handleChange("githubUsername", e.target.value)}
                                    placeholder="e.g. octocat"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="profileDepartment">Department</label>
                                <input
                                    id="profileDepartment"
                                    type="text"
                                    className="form-control"
                                    value={profile.department}
                                    onChange={(e) => handleChange("department", e.target.value)}
                                    placeholder="e.g. CSE / AIDS / ECE"
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="profileYear">Year</label>
                                <select
                                    id="profileYear"
                                    className="form-control"
                                    value={profile.year}
                                    onChange={(e) => handleChange("year", e.target.value)}
                                >
                                    <option value="">Select year</option>
                                    <option value="I">I Year</option>
                                    <option value="II">II Year</option>
                                    <option value="III">III Year</option>
                                    <option value="IV">IV Year</option>
                                </select>
                            </div>

                            <div className="form-group">
                                <label htmlFor="profilePhone">Phone Number</label>
                                <input
                                    id="profilePhone"
                                    type="tel"
                                    className="form-control tabular-nums"
                                    value={profile.phone}
                                    onChange={(e) => handleChange("phone", e.target.value)}
                                    placeholder="Optional contact number"
                                />
                            </div>
                        </div>

                        <div className="form-actions-bar">
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => {
                                    setProfile(initialProfile);
                                    setError("");
                                    setSuccess("");
                                }}
                                disabled={isSaving}
                            >
                                Reset
                            </button>
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={isSaving}
                            >
                                {isSaving ? (
                                    <>
                                        <RefreshCw size={15} className="animate-spin" />
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <>
                                        <Save size={15} />
                                        <span>Save Profile</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </section>
    );
}
