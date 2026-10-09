import React, { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import AdminPage from "./pages/AdminPage";
import StudentPage from "./pages/StudentPage";
import * as api from "./services/api";

function App() {
    const [currentMode, setCurrentMode] = useState("admin"); // "admin" | "student"
    const [activeTab, setActiveTab] = useState("subjects");

    const [subjects, setSubjects] = useState([]);
    const [selectedSubject, setSelectedSubject] = useState(null);
    const [experiments, setExperiments] = useState([]);

    const fetchSubjects = async () => {
        try {
            const data = await api.getSubjects();
            setSubjects(data);
            if (data.length > 0 && !selectedSubject) {
                setSelectedSubject(data[0]);
                fetchExperiments(data[0]._id);
            }
        } catch (error) {
            console.error("Failed to fetch subjects:", error);
        }
    };

    const fetchExperiments = async (subjectId) => {
        try {
            const data = await api.getExperiments(subjectId);
            setExperiments(data);
        } catch (error) {
            console.error("Failed to fetch experiments:", error);
        }
    };

    useEffect(() => {
        fetchSubjects();
    }, []);

    return (
        <div className="app-container">
            <Sidebar
                currentMode={currentMode}
                setCurrentMode={setCurrentMode}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
            />

            <div className="app-main-wrapper">
                <Header currentMode={currentMode} />

                <main className="app-content">
                    {currentMode === "admin" ? (
                        <AdminPage
                            subjects={subjects}
                            setSubjects={setSubjects}
                            selectedSubject={selectedSubject}
                            setSelectedSubject={setSelectedSubject}
                            experiments={experiments}
                            setExperiments={setExperiments}
                            fetchSubjects={fetchSubjects}
                            fetchExperiments={fetchExperiments}
                        />
                    ) : (
                        <StudentPage subjects={subjects} />
                    )}
                </main>
            </div>
        </div>
    );
}

export default App;