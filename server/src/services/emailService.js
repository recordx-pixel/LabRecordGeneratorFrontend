const nodemailer = require("nodemailer");

const SMTP_TIMEOUT_MS = 10000;
const API_TIMEOUT_MS = 12000;

const getEmailConfig = () => {
    const smtpHost = (process.env.SMTP_HOST || "").trim();
    const smtpPortRaw = (process.env.SMTP_PORT || "").trim();
    const smtpPort = Number(smtpPortRaw);
    const smtpUser = (process.env.SMTP_USER || "").trim();
    const smtpPass = (process.env.SMTP_PASS || "").trim();
    const brevoApiKey = (process.env.BREVO_API_KEY || "").trim();
    const mailFrom = (process.env.MAIL_FROM || "").trim();
    const clientUrl = (process.env.CLIENT_URL || "").trim().replace(/\/+$/, "");
    const transportPreference = (process.env.EMAIL_TRANSPORT || "").trim().toLowerCase();

    return {
        smtpHost,
        smtpPort,
        smtpUser,
        smtpPass,
        brevoApiKey,
        mailFrom,
        clientUrl,
        transportPreference
    };
};

const isSmtpConfigured = (config = getEmailConfig()) =>
    Boolean(
        config.smtpHost &&
        Number.isInteger(config.smtpPort) &&
        config.smtpPort > 0 &&
        config.smtpUser &&
        config.smtpPass
    );

const isBrevoApiConfigured = (config = getEmailConfig()) =>
    Boolean(config.brevoApiKey);

const getMissingEmailEnvVars = () => {
    const config = getEmailConfig();
    const missing = [];

    if (!isSmtpConfigured(config) && !isBrevoApiConfigured(config)) {
        missing.push("SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS or BREVO_API_KEY");
    }
    if (!config.mailFrom) missing.push("MAIL_FROM");
    if (!config.clientUrl) missing.push("CLIENT_URL");
    return missing;
};

const isEmailServiceConfigured = () => getMissingEmailEnvVars().length === 0;

const escapeHtml = (value) =>
    String(value || "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

const sanitizeErrorMessage = (message, secrets = []) => {
    let text = String(message || "Unknown email error");
    for (const secret of secrets) {
        if (secret && secret.length >= 4) {
            text = text.split(secret).join("[REDACTED]");
        }
    }
    return text.replace(/token=[a-f0-9]+/gi, "token=[REDACTED]").slice(0, 300);
};

const parseSender = (mailFrom) => {
    const match = mailFrom.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
    return {
        name: match && match[1].trim() ? match[1].trim() : "RecordX",
        email: match ? match[2].trim() : mailFrom
    };
};

const buildEmailContent = ({ studentName, link }) => {
    const safeName = escapeHtml(studentName || "Student");
    return {
        subject: "Verify your RecordX account",
        html: `
            <div style="font-family:Arial,sans-serif;line-height:1.6">
                <h2>Welcome to RecordX, ${safeName}!</h2>
                <p>Please verify your email address to activate your account.</p>
                <p>
                    <a href="${link}"
                       style="display:inline-block;padding:12px 20px;
                       background:#1b365d;color:#fff;text-decoration:none;
                       border-radius:6px">
                        Verify Email Address
                    </a>
                </p>
                <p>This link expires in 24 hours.</p>
                <p>If you did not register, ignore this email.</p>
            </div>
        `,
        text:
            `Welcome to RecordX, ${studentName || "Student"}!\n\n` +
            `Verify your email: ${link}\n\n` +
            "This link expires in 24 hours."
    };
};

const sendViaBrevoSmtp = async ({ config, sender, email, token, content }) => {
    // Guard against accidentally putting a Brevo REST API key in SMTP_PASS.
    if (config.smtpPass.startsWith("xkeysib-")) {
        console.error(
            "Brevo SMTP misconfiguration: SMTP_PASS appears to be a Brevo REST API key (xkeysib-). Use a generated Brevo SMTP key (xsmtpsib-)."
        );
        const err = new Error("Email service credentials are misconfigured on the server.");
        err.isNetworkError = false;
        throw err;
    }

    const transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpPort === 465,
        auth: {
            user: config.smtpUser,
            pass: config.smtpPass
        },
        connectionTimeout: SMTP_TIMEOUT_MS,
        greetingTimeout: SMTP_TIMEOUT_MS,
        socketTimeout: SMTP_TIMEOUT_MS
    });

    try {
        const info = await transporter.sendMail({
            from: {
                name: sender.name,
                address: sender.email
            },
            to: email,
            subject: content.subject,
            html: content.html,
            text: content.text
        });

        console.log("Verification email accepted by Brevo SMTP:", {
            messageId: info.messageId,
            host: config.smtpHost,
            port: config.smtpPort
        });
    } catch (error) {
        const safeDetails = sanitizeErrorMessage(error.message, [
            config.smtpPass,
            config.smtpUser,
            token
        ]);

        console.error("Brevo SMTP send failed:", {
            host: config.smtpHost,
            port: config.smtpPort,
            code: error.code || error.name,
            responseCode: error.responseCode || null,
            command: error.command || null,
            message: safeDetails
        });

        const isTimeoutOrConnection = [
            "ETIMEDOUT",
            "ESOCKET",
            "ECONNECTION",
            "ENETUNREACH",
            "ECONNREFUSED",
            "EHOSTUNREACH",
            "EAI_AGAIN"
        ].includes(error.code);

        if (error.responseCode === 535 || error.code === "EAUTH") {
            const err = new Error(
                "Email authentication failed. Please contact the administrator."
            );
            err.isNetworkError = false;
            throw err;
        }

        if (isTimeoutOrConnection) {
            const err = new Error(
                "Email server timed out while sending verification. Please try again shortly."
            );
            err.isNetworkError = true;
            throw err;
        }

        const err = new Error(
            "Unable to send verification email right now. Please try again later."
        );
        err.isNetworkError = false;
        throw err;
    }
};

const sendViaBrevoApi = async ({ config, sender, email, studentName, token, content }) => {
    // Guard against accidentally putting an SMTP key in BREVO_API_KEY.
    if (config.brevoApiKey.startsWith("xsmtpsib-")) {
        console.error(
            "Brevo API misconfiguration: BREVO_API_KEY appears to be an SMTP key (xsmtpsib-). Use a Brevo REST API v3 key (xkeysib-)."
        );
        throw new Error("Email service credentials are misconfigured on the server.");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
        const response = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
                accept: "application/json",
                "api-key": config.brevoApiKey,
                "content-type": "application/json"
            },
            body: JSON.stringify({
                sender,
                to: [
                    {
                        email,
                        name: studentName || "Student"
                    }
                ],
                subject: content.subject,
                htmlContent: content.html,
                textContent: content.text
            }),
            signal: controller.signal
        });

        if (!response.ok) {
            const rawDetails = await response.text();
            const safeDetails = sanitizeErrorMessage(rawDetails, [
                config.brevoApiKey,
                token
            ]);

            console.error("Brevo HTTPS API send failed:", {
                status: response.status,
                message: safeDetails
            });

            if (response.status === 401 || response.status === 403) {
                throw new Error(
                    "Email authentication failed. Check Brevo API key and authorized IPs."
                );
            }

            throw new Error(
                "Unable to send verification email right now. Please try again later."
            );
        }

        console.log("Verification email accepted by Brevo HTTPS API.");
    } catch (error) {
        if (error.name === "AbortError") {
            console.error("Brevo HTTPS API request timed out.");
            throw new Error(
                "Email server timed out while sending verification. Please try again shortly."
            );
        }
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
};

const sendVerificationEmail = async ({ email, studentName, token }) => {
    const missing = getMissingEmailEnvVars();
    if (missing.length > 0) {
        console.error(
            "Email service misconfigured; missing/invalid env vars:",
            missing.join(", ")
        );
        throw new Error(
            "Email service is not properly configured on the server."
        );
    }

    const config = getEmailConfig();
    const sender = parseSender(config.mailFrom);

    let link;
    try {
        const verificationUrl = new URL("/verify-email", `${config.clientUrl}/`);
        verificationUrl.searchParams.set("token", token);
        link = verificationUrl.toString();
    } catch {
        console.error("Invalid CLIENT_URL format for verification link.");
        throw new Error("Server verification URL is misconfigured.");
    }

    const content = buildEmailContent({ studentName, link });
    const hasSmtp = isSmtpConfigured(config);
    const hasApi = isBrevoApiConfigured(config);

    // Render Free Tier blocks outbound SMTP ports (25, 465, 587), so prefer Brevo HTTPS API (443)
    // when running on Render or when explicitly configured via EMAIL_TRANSPORT=api.
    const preferApi =
        hasApi &&
        (config.transportPreference === "api" ||
            !hasSmtp ||
            (config.transportPreference !== "smtp" &&
                (process.env.RENDER === "true" ||
                    process.env.NODE_ENV === "production")));

    if (preferApi) {
        return sendViaBrevoApi({
            config,
            sender,
            email,
            studentName,
            token,
            content
        });
    }

    try {
        return await sendViaBrevoSmtp({
            config,
            sender,
            email,
            token,
            content
        });
    } catch (smtpError) {
        // If SMTP port is blocked or times out and a Brevo API key is available, fall back to HTTPS (port 443).
        if (smtpError.isNetworkError && hasApi) {
            console.warn(
                "Brevo SMTP unreachable; falling back to Brevo HTTPS API (port 443)."
            );
            return sendViaBrevoApi({
                config,
                sender,
                email,
                studentName,
                token,
                content
            });
        }
        throw smtpError;
    }
};

module.exports = {
    sendVerificationEmail,
    isEmailServiceConfigured,
    getMissingEmailEnvVars
};
