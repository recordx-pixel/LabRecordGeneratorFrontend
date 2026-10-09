const BASE_URL = "http://localhost:5000/api";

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
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(subjectData)
    });
    const data = await response.json();
    if (!data.success) {
        throw new Error(data.message || "Failed to create subject");
    }
    return data.subject || data;
};

export const getExperiments = async (subjectId) => {
    const response = await fetch(`${BASE_URL}/subjects/${subjectId}/experiments`);
    const data = await response.json();
    if (!data.success) {
        throw new Error(data.message || "Failed to fetch experiments");
    }
    return data.experiments;
};

export const createExperiment = async (subjectId, experimentData) => {
    const response = await fetch(`${BASE_URL}/subjects/${subjectId}/experiments`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(experimentData)
    });
    const data = await response.json();
    if (!data.success) {
        throw new Error(data.message || "Failed to create experiment");
    }
    return data.experiment || data;
};

export const updateExperiment = async (experimentId, experimentData) => {
    const response = await fetch(`${BASE_URL}/experiments/${experimentId}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(experimentData)
    });
    const data = await response.json();
    if (!data.success) {
        throw new Error(data.message || "Failed to update experiment");
    }
    return data.experiment || data;
};

export const deleteExperiment = async (experimentId) => {
    const response = await fetch(`${BASE_URL}/experiments/${experimentId}`, {
        method: "DELETE"
    });
    const data = await response.json();
    if (!data.success) {
        throw new Error(data.message || "Failed to delete experiment");
    }
    return data;
};

export const generateRecord = async (recordPayload) => {
    const response = await fetch(`${BASE_URL}/records/generate`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(recordPayload)
    });
    const data = await response.json();
    if (!data.success) {
        throw new Error(data.message || "Failed to generate record");
    }
    return data.record;
};

export const generateRecordPdf = async (recordData) => {
    const response = await fetch(`${BASE_URL}/records/pdf`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(recordData)
    });
    if (!response.ok) {
        let errorMsg = "Failed to generate PDF";
        try {
            const errData = await response.json();
            errorMsg = errData.message || errorMsg;
        } catch (_) {}
        throw new Error(errorMsg);
    }
    return await response.blob();
};
