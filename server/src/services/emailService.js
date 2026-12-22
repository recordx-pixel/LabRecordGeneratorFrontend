
const nodemailer = require("nodemailer");

const sendVerificationEmail = async ({
    email,
    studentName,
    token
}) => {
    const {
        SMTP_HOST,
        SMTP_PORT,
        SMTP_USER,
        SMTP_PASS,
        MAIL_FROM,
        CLIENT_URL
    } = process.env;

    if (
        !SMTP_HOST ||
        !SMTP_PORT ||
        !SMTP_USER ||
        !SMTP_PASS ||
        !MAIL_FROM ||
        !CLIENT_URL
    ) {
        throw new Error(
            "Missing SMTP or email configuration environment variables"
        );
    }

    // Parse sender information.
    const match = MAIL_FROM.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);

    const sender = {
        name: match ? match[1].trim() : "RecordX",
        email: match ? match[2].trim() : MAIL_FROM.trim()
    };

    // Generate verification URL.
    const verificationUrl = new URL(
        "/verify-email",
        CLIENT_URL
    );

    verificationUrl.searchParams.set("token", token);

    const link = verificationUrl.toString();

    // Escape HTML to prevent HTML injection.
    const escapeHtml = (value) =>
        String(value || "").replace(/[&<>"']/g, (char) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);

    const safeName = escapeHtml(studentName || "Student");

    // Configure Brevo SMTP.
    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: Number(SMTP_PORT) === 465,
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS
        }
    });

    // Send verification email.
    try {
        const info = await transporter.sendMail({
            from: {
                name: sender.name,
                address: sender.email
            },
            to: email,
            subject: "Verify your RecordX account",

            html: `
                <div style="font-family:Arial,sans-serif;line-height:1.6">
                    <h2>Welcome to RecordX, ${safeName}!</h2>

                    <p>
                        Please verify your email address
                        to activate your account.
                    </p>

                    <p>
                        <a href="${link}"
                           style="display:inline-block;
                           padding:12px 20px;
                           background:#2563eb;
                           color:#fff;
                           text-decoration:none;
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
        });

        console.log(
            "Verification email accepted by SMTP:",
            info.messageId
        );

    } catch (error) {
        console.error(
            "Brevo SMTP send failed:",
            error.code || error.name,
            error.responseCode || "",
            error.message
        );

        throw new Error(
            "Brevo SMTP could not send the verification email."
        );
    }
};

module.exports = { sendVerificationEmail };
