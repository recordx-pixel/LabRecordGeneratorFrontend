
const sendVerificationEmail = async ({
    email,
    studentName,
    token
}) => {
    const apiKey = process.env.BREVO_API_KEY;
    const mailFrom = process.env.MAIL_FROM;
    const clientUrl = process.env.CLIENT_URL;

    if (!apiKey || !mailFrom || !clientUrl) {
        throw new Error(
            "Missing BREVO_API_KEY, MAIL_FROM, or CLIENT_URL"
        );
    }

    // Supports: RecordX <verified-sender@example.com>
    const match = mailFrom.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);

    const sender = {
        name: match ? match[1].trim() : "RecordX",
        email: match ? match[2].trim() : mailFrom.trim()
    };

    const verificationUrl = new URL(
        "/verify-email",
        clientUrl
    );
    verificationUrl.searchParams.set("token", token);

    const escapeHtml = (value) =>
        String(value || "").replace(/[&<>"']/g, (char) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);

    const safeName = escapeHtml(studentName || "Student");
    const link = verificationUrl.toString();

    const response = await fetch(
        "https://api.brevo.com/v3/smtp/email",
        {
            method: "POST",
            headers: {
                "accept": "application/json",
                "api-key": apiKey,
                "content-type": "application/json"
            },
            body: JSON.stringify({
                sender,
                to: [{
                    email,
                    name: studentName || "Student"
                }],
                subject: "Verify your RecordX account",
                htmlContent: `
                    <div style="font-family:Arial,sans-serif;line-height:1.6">
                        <h2>Welcome to RecordX, ${safeName}!</h2>
                        <p>Please verify your email address to activate your account.</p>
                        <p>
                            <a href="${link}"
                               style="display:inline-block;padding:12px 20px;
                               background:#2563eb;color:#fff;text-decoration:none;
                               border-radius:6px">
                                Verify Email Address
                            </a>
                        </p>
                        <p>This link expires in 24 hours.</p>
                        <p>If you did not register, ignore this email.</p>
                    </div>
                `,
                textContent:
                    `Welcome to RecordX, ${studentName || "Student"}!\n\n` +
                    `Verify your email: ${link}\n\n` +
                    "This link expires in 24 hours."
            })
        }
    );

    if (!response.ok) {
        const details = await response.text();

        // Do not log API keys or verification tokens.
        console.error(
            "Brevo send failed:",
            response.status,
            details.slice(0, 1000)
        );

        throw new Error(
            `Brevo could not send the verification email (HTTP ${response.status})`
        );
    }

    console.log("Verification email accepted by Brevo.");
};

module.exports = { sendVerificationEmail };
