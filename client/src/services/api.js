
const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const verifyEmail = async (token) => {
    const response = await fetch(
        `${BASE_URL}/auth/student/verify-email?token=${encodeURIComponent(token)}`
    );
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Verification failed");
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


export const generateRecord = async (recordPayload) => {
    const token = localStorage.getItem("recordx_student_token");

    if (!token) {
        throw new Error("Student login required. Please sign in again.");
    }

    const response = await fetch(`${BASE_URL}/records/generate`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(recordPayload)
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to generate record");
    }

    return data.record;
};

export const generateRecordPdf = async (recordData) => {
    const token = localStorage.getItem("recordx_student_token");

    if (!token) {
        throw new Error("Student login required. Please sign in again.");
    }

    const response = await fetch(`${BASE_URL}/records/pdf`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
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
