const Experiment = require("../models/Experiment");

const getExperimentsBySubject = async (req, res) => {
    try {
        const experiments = await Experiment.find({
            subjectId: req.params.subjectId
        }).sort({
            experimentNumber: 1
        });

        res.json({
            success: true,
            experiments
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
const createExperiment = async (req, res) => {
    try {
        const {
            experimentNumber,
            experimentTitle,
            githubUrl
        } = req.body;

        if (!experimentNumber || !experimentTitle || !githubUrl) {
            return res.status(400).json({
                success: false,
                message: "Experiment number, title and GitHub URL are required"
            });
        }

        let github;

        try {
            github = new URL(githubUrl);
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: "Invalid GitHub URL"
            });
        }

        if (
            github.protocol !== "https:" ||
            github.hostname !== "github.com"
        ) {
            return res.status(400).json({
                success: false,
                message: "GitHub URL must be a valid https://github.com repository URL"
            });
        }

        const pathParts = github.pathname
            .split("/")
            .filter(Boolean);

        if (pathParts.length !== 2) {
            return res.status(400).json({
                success: false,
                message: "GitHub URL must contain username and repository name"
            });
        }

        const repositoryName = pathParts[1];

        const experiment = await Experiment.create({
            subjectId: req.params.subjectId,
            experimentNumber,
            experimentTitle,
            githubUrl,
            repositoryName
        });

        res.status(201).json({
            success: true,
            message: "Experiment created successfully",
            experiment
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const updateExperiment = async (req, res) => {
    try {
        const {
            experimentNumber,
            experimentTitle,
            githubUrl
        } = req.body;

        if (!experimentNumber || !experimentTitle || !githubUrl) {
            return res.status(400).json({
                success: false,
                message: "Experiment number, title and GitHub URL are required"
            });
        }

        let github;

        try {
            github = new URL(githubUrl);
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: "Invalid GitHub URL"
            });
        }

        if (
            github.protocol !== "https:" ||
            github.hostname !== "github.com"
        ) {
            return res.status(400).json({
                success: false,
                message: "GitHub URL must be a valid https://github.com repository URL"
            });
        }

        const pathParts = github.pathname
            .split("/")
            .filter(Boolean);

        if (pathParts.length !== 2) {
            return res.status(400).json({
                success: false,
                message: "GitHub URL must contain username and repository name"
            });
        }

        const repositoryName = pathParts[1];

        const experiment = await Experiment.findByIdAndUpdate(
            req.params.experimentId,
            {
                experimentNumber,
                experimentTitle,
                githubUrl,
                repositoryName
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!experiment) {
            return res.status(404).json({
                success: false,
                message: "Experiment not found"
            });
        }

        res.json({
            success: true,
            message: "Experiment updated successfully",
            experiment
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const deleteExperiment = async (req, res) => {
    try {
        const experiment = await Experiment.findByIdAndDelete(
            req.params.experimentId
        );

        if (!experiment) {
            return res.status(404).json({
                success: false,
                message: "Experiment not found"
            });
        }

        res.json({
            success: true,
            message: "Experiment deleted successfully"
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    getExperimentsBySubject,
    createExperiment,
    updateExperiment,
    deleteExperiment
};
