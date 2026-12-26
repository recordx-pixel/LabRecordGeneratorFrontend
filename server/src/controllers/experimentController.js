const Experiment = require("../models/Experiment");
const AdminGitHub = require("../models/AdminGitHub");
const { parseReadmeContent } = require("../services/readmeParser");
const {
    getRepositoryReadme,
    getRawMarkdownFile,
    decryptToken
} = require("../services/githubService");

const getAdminGithubAccessToken = async (req) => {
    try {
        if (req?.user?.role === "admin") {
            const adminKey = req.user.username || "admin";
            const doc = await AdminGitHub.findOne({ adminKey }).select(
                "+githubAccessToken +githubAccounts.accessToken"
            );
            if (doc) {
                const accounts = Array.isArray(doc.githubAccounts) ? doc.githubAccounts : [];
                const primary =
                    accounts.find((acc) => acc.isPrimary && acc.accessToken) ||
                    accounts.find((acc) => acc.accessToken);
                if (primary?.accessToken) {
                    const decrypted = decryptToken(primary.accessToken);
                    if (decrypted) {
                        console.log(`[README-FETCH] auth=admin-oauth user=${primary.username || "unknown"}`);
                        return decrypted;
                    }
                    console.warn(`[README-FETCH] auth=admin-oauth decrypt FAILED for adminKey=${adminKey}`);
                }
                if (doc.githubAccessToken) {
                    const decrypted = decryptToken(doc.githubAccessToken);
                    if (decrypted) {
                        console.log(`[README-FETCH] auth=admin-legacy-oauth adminKey=${adminKey}`);
                        return decrypted;
                    }
                }
            }
        }
    } catch (err) {
        console.warn(`[README-FETCH] auth lookup error: ${err.message}`);
    }
    const envToken = (process.env.GITHUB_TOKEN || "").trim();
    if (envToken) {
        console.log("[README-FETCH] auth=env-GITHUB_TOKEN");
        return envToken;
    }
    console.log("[README-FETCH] auth=none (unauthenticated)");
    return null;
};

const normalizeExactRepoNames = (raw, primaryRepoName = "") => {
    const items = Array.isArray(raw)
        ? raw
        : typeof raw === "string"
          ? raw.split(/[,\n]+/)
          : [];

    const primaryLower = String(primaryRepoName || "").trim().toLowerCase();
    const seen = new Set(primaryLower ? [primaryLower] : []);
    const result = [];

    for (const item of items) {
        const cleaned = String(item || "")
            .trim()
            .replace(/\.git$/i, "")
            .slice(0, 120);
        const lower = cleaned.toLowerCase();
        if (!cleaned || seen.has(lower)) continue;
        seen.add(lower);
        result.push(cleaned);
        if (result.length >= 20) break;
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

    const owner = pathParts[0];
    const repositoryName = pathParts[1].replace(/\.git$/i, "");
    if (!owner || !repositoryName) {
        return {
            error: "GitHub URL must contain username and repository name"
        };
    }

    const branch = isFile ? pathParts[3] : "main";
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
        owner,
        repositoryName,
        branch,
        isRepo,
        isFile,
        filePath
    };
};

const resolveReadmeForGithubUrl = async (parsedGithub, accessToken = null) => {
    if (!parsedGithub?.owner || !parsedGithub?.repositoryName) {
        console.warn("[README-FETCH] abort: missing owner or repositoryName");
        return { content: "", fileName: "" };
    }

    console.log(
        `[README-FETCH] start owner=${parsedGithub.owner} repo=${parsedGithub.repositoryName} branch=${parsedGithub.branch} isFile=${parsedGithub.isFile} filePath="${parsedGithub.filePath || ""}" hasToken=${Boolean(accessToken)}`
    );

    if (parsedGithub.isFile && parsedGithub.filePath) {
        if (/\.(md|markdown|txt)$/i.test(parsedGithub.filePath)) {
            const content = await getRawMarkdownFile(
                parsedGithub.owner,
                parsedGithub.repositoryName,
                parsedGithub.branch,
                parsedGithub.filePath,
                { accessToken }
            );
            if (content && content.trim()) {
                const fileName = parsedGithub.filePath.split("/").pop() || "README.md";
                console.log(`[README-FETCH] SUCCESS file=${fileName} chars=${content.length}`);
                return { content, fileName };
            }
            console.warn(`[README-FETCH] MISS raw file empty/not found for ${parsedGithub.filePath}`);
        } else {
            // Folder /tree/ URL: try README.md inside that folder
            const folderReadmePath = `${parsedGithub.filePath.replace(/\/+$/, "")}/README.md`;
            const content = await getRawMarkdownFile(
                parsedGithub.owner,
                parsedGithub.repositoryName,
                parsedGithub.branch,
                folderReadmePath,
                { accessToken }
            );
            if (content && content.trim()) {
                console.log(`[README-FETCH] SUCCESS folder README=${folderReadmePath} chars=${content.length}`);
                return { content, fileName: "README.md" };
            }
            console.warn(`[README-FETCH] MISS folder README not found for ${folderReadmePath}`);
        }
        return { content: "", fileName: "" };
    }

    const content = await getRepositoryReadme(
        parsedGithub.owner,
        parsedGithub.repositoryName,
        { forceRefresh: true, accessToken }
    );
    if (content && content.trim()) {
        console.log(`[README-FETCH] SUCCESS repo README chars=${content.length}`);
        return { content, fileName: "README.md" };
    }
    console.warn(`[README-FETCH] MISS no README resolved for ${parsedGithub.owner}/${parsedGithub.repositoryName}`);
    return { content: "", fileName: "" };
};

const fetchExperimentReadme = async (req, res) => {
    try {
        const { githubUrl, isRepo, isFile } = req.body;
        if (!githubUrl) {
            return res.status(400).json({
                success: false,
                message: "GitHub URL is required"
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

        const accessToken = await getAdminGithubAccessToken(req);
        const fetched = await resolveReadmeForGithubUrl(parsedGithub, accessToken);
        if (!fetched.content) {
            return res.status(200).json({
                success: true,
                found: false,
                message: "No README found. Please upload the README.md file manually."
            });
        }

        const parsed = parseReadmeContent(fetched.content, fetched.fileName);
        return res.status(200).json({
            success: true,
            found: true,
            readmeContent: parsed.readmeContent,
            readmeFileName: parsed.readmeFileName,
            headingCount: parsed.readmeHeadings.length,
            charCount: parsed.readmeContent.length
        });
    } catch (error) {
        console.error("Fetch experiment README error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to fetch README from GitHub"
        });
    }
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
            isRepo,
            isFile,
            exactRepoNames,
            readmeContent,
            readmeFileName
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

        let effectiveReadmeContent = typeof readmeContent === "string" ? readmeContent : "";
        let effectiveReadmeFileName = readmeFileName || "";
        let readmeSource = effectiveReadmeContent.trim() ? "manual" : "none";

        if (!effectiveReadmeContent.trim()) {
            const accessToken = await getAdminGithubAccessToken(req);
                const fetched = await resolveReadmeForGithubUrl(parsedGithub, accessToken);
            if (fetched.content) {
                effectiveReadmeContent = fetched.content;
                effectiveReadmeFileName = fetched.fileName;
                readmeSource = "github";
            }
        }

        const parsedReadme = parseReadmeContent(effectiveReadmeContent, effectiveReadmeFileName);
        const needsManualReadme = !parsedReadme.readmeContent;

        const experiment = await Experiment.create({
            subjectId: req.params.subjectId,
            experimentNumber,
            experimentTitle,
            githubUrl: parsedGithub.githubUrl,
            repositoryName: parsedGithub.repositoryName,
            exactRepoNames: normalizeExactRepoNames(exactRepoNames, parsedGithub.repositoryName),
            isRepo: parsedGithub.isRepo,
            isFile: parsedGithub.isFile,
            filePath: parsedGithub.filePath,
            readmeContent: parsedReadme.readmeContent,
            readmeFileName: parsedReadme.readmeFileName,
            readmeHeadings: parsedReadme.readmeHeadings,
            readmeTokens: parsedReadme.readmeTokens
        });

        res.status(201).json({
            success: true,
            message: needsManualReadme
                ? "Experiment created, but no README was found at the GitHub URL. Please upload README.md manually."
                : readmeSource === "github"
                  ? "Experiment created and README fetched from GitHub automatically."
                  : "Experiment created successfully",
            needsManualReadme,
            readmeSource,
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
            isRepo,
            isFile,
            exactRepoNames,
            readmeContent,
            readmeFileName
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
        if (exactRepoNames !== undefined) {
            updateFields.exactRepoNames = normalizeExactRepoNames(
                exactRepoNames,
                parsedGithub.repositoryName
            );
        }
        let readmeSource = "unchanged";
        let needsManualReadme = false;

        if (readmeContent !== undefined) {
            let effectiveReadmeContent = typeof readmeContent === "string" ? readmeContent : "";
            let effectiveReadmeFileName = readmeFileName || "";

            if (!effectiveReadmeContent.trim()) {
                const accessToken = await getAdminGithubAccessToken(req);
                const fetched = await resolveReadmeForGithubUrl(parsedGithub, accessToken);
                if (fetched.content) {
                    effectiveReadmeContent = fetched.content;
                    effectiveReadmeFileName = fetched.fileName;
                    readmeSource = "github";
                } else {
                    readmeSource = "none";
                }
            } else {
                readmeSource = "manual";
            }

            const parsedReadme = parseReadmeContent(effectiveReadmeContent, effectiveReadmeFileName);
            updateFields.readmeContent = parsedReadme.readmeContent;
            updateFields.readmeFileName = parsedReadme.readmeFileName;
            updateFields.readmeHeadings = parsedReadme.readmeHeadings;
            updateFields.readmeTokens = parsedReadme.readmeTokens;
            needsManualReadme = !parsedReadme.readmeContent;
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
            message: needsManualReadme
                ? "Experiment updated, but no README was found at the GitHub URL. Please upload README.md manually."
                : readmeSource === "github"
                  ? "Experiment updated and README fetched from GitHub automatically."
                  : "Experiment updated successfully",
            needsManualReadme,
            readmeSource,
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
    fetchExperimentReadme,
    createExperiment,
    updateExperiment,
    deleteExperiment
};
