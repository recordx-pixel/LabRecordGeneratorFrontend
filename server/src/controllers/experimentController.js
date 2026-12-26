const Experiment = require("../models/Experiment");

const normalizeKeywords = (raw) => {
    const items = Array.isArray(raw)
        ? raw
        : typeof raw === "string"
          ? raw.split(",")
          : [];

    const seen = new Set();
    const result = [];

    for (const item of items) {
        const cleaned = String(item || "").trim().toLowerCase().slice(0, 60);
        if (cleaned && !seen.has(cleaned)) {
            seen.add(cleaned);
            result.push(cleaned);
            if (result.length >= 25) break;
        }
    }

    return result;
};

const parseGithubUrl = (rawUrl, { requestedIsFile, requestedIsRepo } = {}) => {
    const cleanedUrl = String(rawUrl || "").trim();
    let github;

    try {
        github = new URL(cleanedUrl);
    } catch {
        return { error: "Invalid GitHub URL" };
    }

    if (
        github.protocol !== "https:" ||
        (github.hostname !== "github.com" && github.hostname !== "www.github.com")
    ) {
        return {
            error: "GitHub URL must be a valid https://github.com repository or file URL"
        };
    }

    const pathParts = github.pathname.split("/").filter(Boolean);

    // Reject single-segment URLs like https://github.com/username
    if (pathParts.length < 2) {
        return {
            error: "GitHub URL must contain username and repository name"
        };
    }

    const urlIsRepo = pathParts.length === 2;
    const urlIsFile =
        pathParts.length >= 4 &&
        (pathParts[2] === "blob" || pathParts[2] === "tree") &&
        Boolean(pathParts[3]);

    if (!urlIsRepo && !urlIsFile) {
        return {
            error: "GitHub URL must be a repository URL (https://github.com/user/repo) or a file/folder link (/blob/ or /tree/)"
        };
    }

    const explicitFile =
        typeof requestedIsFile === "boolean"
            ? requestedIsFile
            : typeof requestedIsRepo === "boolean"
              ? !requestedIsRepo
              : null;

    if (explicitFile === true && !urlIsFile) {
        return {
            error: "File type requires a GitHub /blob/ or /tree/ URL (e.g. https://github.com/user/repo/blob/main/exp-01.md)"
        };
    }
    if (explicitFile === false && !urlIsRepo) {
        return {
            error: "Repository type requires a root GitHub repository URL (https://github.com/user/repo)"
        };
    }

    const isFile = explicitFile !== null ? explicitFile : urlIsFile;
    const isRepo = !isFile;

    const repositoryName = pathParts[1].replace(/\.git$/i, "");
    if (!repositoryName) {
        return {
            error: "GitHub URL must contain username and repository name"
        };
    }

    const filePath = isFile
        ? pathParts
              .slice(4)
              .map((segment) => {
                  try {
                      return decodeURIComponent(segment);
                  } catch {
                      return segment;
                  }
              })
              .join("/")
        : "";

    return {
        githubUrl: cleanedUrl,
        repositoryName,
        isRepo,
        isFile,
        filePath
    };
};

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
            githubUrl,
            keywords,
            isRepo,
            isFile
        } = req.body;

        if (!experimentNumber || !experimentTitle || !githubUrl) {
            return res.status(400).json({
                success: false,
                message: "Experiment number, title and GitHub URL are required"
            });
        }

        const parsedGithub = parseGithubUrl(githubUrl, {
            requestedIsFile: isFile,
            requestedIsRepo: isRepo
        });
        if (parsedGithub.error) {
            return res.status(400).json({
                success: false,
                message: parsedGithub.error
            });
        }

        const experiment = await Experiment.create({
            subjectId: req.params.subjectId,
            experimentNumber,
            experimentTitle,
            githubUrl: parsedGithub.githubUrl,
            repositoryName: parsedGithub.repositoryName,
            isRepo: parsedGithub.isRepo,
            isFile: parsedGithub.isFile,
            filePath: parsedGithub.filePath,
            keywords: normalizeKeywords(keywords)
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
            githubUrl,
            keywords,
            isRepo,
            isFile
        } = req.body;

        if (!experimentNumber || !experimentTitle || !githubUrl) {
            return res.status(400).json({
                success: false,
                message: "Experiment number, title and GitHub URL are required"
            });
        }

        const parsedGithub = parseGithubUrl(githubUrl, {
            requestedIsFile: isFile,
            requestedIsRepo: isRepo
        });
        if (parsedGithub.error) {
            return res.status(400).json({
                success: false,
                message: parsedGithub.error
            });
        }

        const updateFields = {
            experimentNumber,
            experimentTitle,
            githubUrl: parsedGithub.githubUrl,
            repositoryName: parsedGithub.repositoryName,
            isRepo: parsedGithub.isRepo,
            isFile: parsedGithub.isFile,
            filePath: parsedGithub.filePath
        };
        if (keywords !== undefined) {
            updateFields.keywords = normalizeKeywords(keywords);
        }

        const experiment = await Experiment.findByIdAndUpdate(
            req.params.experimentId,
            updateFields,
            {
                returnDocument: "after",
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
