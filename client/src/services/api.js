
const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const submitBugReport = async (payload) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    try {
        const response = await fetch(`${BASE_URL}/support/bug-report`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload),
            signal: controller.signal
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to submit bug report");
        }

        return data;
    } catch (err) {
        if (err?.name === "AbortError") {
            throw new Error("Request timed out. Please try again.");
        }
        throw err;
    } finally {
        clearTimeout(timeoutId);
    }
};

export const getBugReports = async (status = "all") => {
    const query = status && status !== "all" ? `?status=${encodeURIComponent(status)}` : "";
    const response = await fetch(`${BASE_URL}/support/bug-reports${query}`, {
        headers: getAdminHeaders()
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load bug reports");
    }

    return {
        reports: Array.isArray(data.reports) ? data.reports : [],
        counts: data.counts || { total: 0, open: 0, in_progress: 0, resolved: 0 }
    };
};

export const updateBugReport = async (reportId, updates) => {
    const response = await fetch(`${BASE_URL}/support/bug-reports/${reportId}`, {
        method: "PATCH",
        headers: getAdminHeaders(true),
        body: JSON.stringify(updates)
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to update bug report");
    }

    return data.report;
};

export const deleteBugReport = async (reportId) => {
    const response = await fetch(`${BASE_URL}/support/bug-reports/${reportId}`, {
        method: "DELETE",
        headers: getAdminHeaders()
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to delete bug report");
    }

    return data;
};

export const createSubjectRequest = async (payload) => {
    const response = await fetch(`${BASE_URL}/subject-requests`, {
        method: "POST",
        headers: getStudentHeaders(true),
        body: JSON.stringify(payload)
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to submit subject request");
    }

    return data.request;
};

export const getMySubjectRequests = async () => {
    const response = await fetch(`${BASE_URL}/subject-requests/mine`, {
        headers: getStudentHeaders()
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load your subject requests");
    }

    return Array.isArray(data.requests) ? data.requests : [];
};

export const getAdminSubjectRequests = async (status = "all") => {
    const query = status && status !== "all" ? `?status=${encodeURIComponent(status)}` : "";
    const response = await fetch(`${BASE_URL}/subject-requests${query}`, {
        headers: getAdminHeaders()
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load subject requests");
    }

    return {
        requests: Array.isArray(data.requests) ? data.requests : [],
        counts: data.counts || { total: 0, pending: 0, approved: 0, rejected: 0 }
    };
};

export const reviewSubjectRequest = async (requestId, payload) => {
    const response = await fetch(`${BASE_URL}/subject-requests/${requestId}`, {
        method: "PATCH",
        headers: getAdminHeaders(true),
        body: JSON.stringify(payload)
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to update subject request");
    }

    return data;
};

export const deleteSubjectRequest = async (requestId) => {
    const response = await fetch(`${BASE_URL}/subject-requests/${requestId}`, {
        method: "DELETE",
        headers: getAdminHeaders()
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to delete subject request");
    }

    return data;
};

export const getGoogleAuthUrl = async (role = "student") => {
    const query = role === "admin" ? "?role=admin" : "";
    const response = await fetch(`${BASE_URL}/auth/student/google/start${query}`);
    const data = await response.json();

    if (!response.ok || !data.success || !data.authorizationUrl) {
        throw new Error(data.message || "Unable to start Google sign-in");
    }

    return data.authorizationUrl;
};

export const exchangeGoogleAuthCode = async (code) => {
    const response = await fetch(`${BASE_URL}/auth/student/google/exchange`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ code })
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to complete Google sign-in");
    }

    return data;
};

export const completeGoogleSignup = async (payload) => {
    const response = await fetch(`${BASE_URL}/auth/student/google/complete`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to create student account");
    }

    return data;
};

const getAdminHeaders = (includeJson = false) => {
    const headers = {};

    if (includeJson) {
        headers["Content-Type"] = "application/json";
    }

    const token = localStorage.getItem("recordx_admin_token");

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return headers;
};

export const getSubjects = async () => {
    const response = await fetch(`${BASE_URL}/subjects`);
    const data = await response.json();

    if (!data.success) {
        throw new Error(data.message || "Failed to fetch subjects");
    }

    return data.subjects;
};

export const createSubject = async (subjectData) => {
    const response = await fetch(`${BASE_URL}/subjects`, {
        method: "POST",
        headers: getAdminHeaders(true),
        body: JSON.stringify(subjectData)
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to create subject");
    }

    return data.subject || data;
};

export const updateSubject = async (subjectId, subjectData) => {
    const response = await fetch(`${BASE_URL}/subjects/${subjectId}`, {
        method: "PUT",
        headers: getAdminHeaders(true),
        body: JSON.stringify(subjectData)
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to update subject");
    }

    return data.subject || data;
};

export const deleteSubject = async (subjectId) => {
    const response = await fetch(`${BASE_URL}/subjects/${subjectId}`, {
        method: "DELETE",
        headers: getAdminHeaders()
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to delete subject");
    }

    return data;
};

export const getExperiments = async (subjectId) => {
    const response = await fetch(
        `${BASE_URL}/subjects/${subjectId}/experiments`
    );

    const data = await response.json();

    if (!data.success) {
        throw new Error(data.message || "Failed to fetch experiments");
    }

    return data.experiments;
};

export const fetchExperimentReadmeFromUrl = async (githubUrl, { isRepo, isFile } = {}) => {
    const response = await fetch(`${BASE_URL}/experiments/fetch-readme`, {
        method: "POST",
        headers: getAdminHeaders(true),
        body: JSON.stringify({ githubUrl, isRepo, isFile })
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to fetch README from GitHub");
    }

    return data;
};

export const createExperiment = async (subjectId, experimentData) => {
    const response = await fetch(
        `${BASE_URL}/subjects/${subjectId}/experiments`,
        {
            method: "POST",
            headers: getAdminHeaders(true),
            body: JSON.stringify(experimentData)
        }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to create experiment");
    }

    return data.experiment || data;
};

export const updateExperiment = async (experimentId, experimentData) => {
    const response = await fetch(
        `${BASE_URL}/experiments/${experimentId}`,
        {
            method: "PUT",
            headers: getAdminHeaders(true),
            body: JSON.stringify(experimentData)
        }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to update experiment");
    }

    return data.experiment || data;
};

export const deleteExperiment = async (experimentId) => {
    const response = await fetch(
        `${BASE_URL}/experiments/${experimentId}`,
        {
            method: "DELETE",
            headers: getAdminHeaders()
        }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to delete experiment");
    }

    return data;
};


const getStudentHeaders = (includeJson = false) => {
    const token =
        localStorage.getItem("recordx_student_token") ||
        localStorage.getItem("recordx_admin_token");

    if (!token) {
        throw new Error("Login required. Please sign in again.");
    }

    const headers = {
        Authorization: `Bearer ${token}`
    };

    if (includeJson) {
        headers["Content-Type"] = "application/json";
    }

    return headers;
};

export const getMyStudentProfile = async () => {
    const response = await fetch(`${BASE_URL}/students/me`, {
        headers: getStudentHeaders(false)
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load student profile");
    }

    return data.student;
};

export const updateMyStudentProfile = async (profileData) => {
    const response = await fetch(`${BASE_URL}/students/me`, {
        method: "PUT",
        headers: getStudentHeaders(true),
        body: JSON.stringify(profileData)
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to save student profile");
    }

    return data;
};

export const getGitHubConnectUrl = async () => {
    const response = await fetch(`${BASE_URL}/github/connect`, {
        headers: getStudentHeaders()
    });
    const data = await response.json();

    if (!response.ok || !data.success || !data.authorizationUrl) {
        throw new Error(data.message || "Failed to start GitHub connection");
    }

    return data.authorizationUrl;
};

export const getGitHubConnectLink = async () => {
    const response = await fetch(`${BASE_URL}/github/connect?mode=link`, {
        headers: getStudentHeaders()
    });
    const data = await response.json();

    if (!response.ok || !data.success || !data.authorizationUrl) {
        throw new Error(data.message || "Failed to generate GitHub connect link");
    }

    return {
        authorizationUrl: data.authorizationUrl,
        expiresAt: data.expiresAt || null
    };
};

export const getGitHubStatus = async () => {
    const response = await fetch(`${BASE_URL}/github/status`, {
        headers: getStudentHeaders()
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to fetch GitHub status");
    }

    return data.github;
};

export const getGitHubRepositories = async (forceRefresh = false) => {
    const query = forceRefresh ? "?forceRefresh=true" : "";
    const response = await fetch(`${BASE_URL}/github/repos${query}`, {
        headers: getStudentHeaders()
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to fetch GitHub repositories");
    }

    return data;
};

export const getGitHubRepositoryFiles = async (
    owner,
    repoName,
    { branch = "main", forceRefresh = false } = {}
) => {
    const params = new URLSearchParams();
    if (branch) params.set("branch", branch);
    if (forceRefresh) params.set("forceRefresh", "true");
    const query = params.toString() ? `?${params.toString()}` : "";

    const response = await fetch(
        `${BASE_URL}/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/files${query}`,
        { headers: getStudentHeaders() }
    );
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to fetch repository markdown files");
    }

    return data;
};

export const forkGitHubRepositories = async ({ items = [], accountGithubId = "" } = {}) => {
    const response = await fetch(`${BASE_URL}/github/fork`, {
        method: "POST",
        headers: getStudentHeaders(true),
        body: JSON.stringify({ items, accountGithubId })
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        const err = new Error(data.message || "Failed to fork repositories");
        err.code = data.code;
        throw err;
    }

    return data;
};

export const setPrimaryGitHubAccount = async (githubId) => {
    const response = await fetch(
        `${BASE_URL}/github/accounts/${encodeURIComponent(githubId)}/primary`,
        {
            method: "POST",
            headers: getStudentHeaders()
        }
    );
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to set primary GitHub account");
    }

    return data.github;
};

export const removeGitHubAccount = async (githubId) => {
    const response = await fetch(
        `${BASE_URL}/github/accounts/${encodeURIComponent(githubId)}`,
        {
            method: "DELETE",
            headers: getStudentHeaders()
        }
    );
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to disconnect GitHub account");
    }

    return data.github;
};

export const disconnectGitHub = async () => {
    const response = await fetch(`${BASE_URL}/github/disconnect`, {
        method: "POST",
        headers: getStudentHeaders()
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to disconnect GitHub account");
    }

    return data;
};

const getRecordHeaders = (json = true) => {
    const studentToken = localStorage.getItem("recordx_student_token");
    const adminToken = localStorage.getItem("recordx_admin_token");
    const token = studentToken || adminToken;
    const headers = {};
    if (json) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
};

export const generateRecord = async (recordPayload) => {
    const response = await fetch(`${BASE_URL}/records/generate`, {
        method: "POST",
        headers: getRecordHeaders(true),
        body: JSON.stringify(recordPayload)
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        const error = new Error(data.message || "Failed to generate record");
        error.status = response.status;
        throw error;
    }

    return {
        record: data.record,
        repositories: Array.isArray(data.repositories) ? data.repositories : []
    };
};

export const generateQrCodes = async (urls = []) => {
    const response = await fetch(`${BASE_URL}/records/qr-codes`, {
        method: "POST",
        headers: getRecordHeaders(true),
        body: JSON.stringify({ urls })
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to generate QR codes");
    }

    return data.qrCodes || {};
};

export const generateRecordPdf = async (recordData) => {
    const response = await fetch(`${BASE_URL}/records/pdf`, {
        method: "POST",
        headers: getRecordHeaders(true),
        body: JSON.stringify(recordData)
    });

    if (!response.ok) {
        let message = "Failed to generate PDF";

        try {
            const data = await response.json();
            message = data.message || message;
        } catch {
            // Keep the default error message if the response isn't JSON.
        }

        throw new Error(message);
    }

    return await response.blob();
};
