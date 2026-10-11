
const { Resend } = require("resend");

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

async function sendVerificationEmail({ email, studentName, token }) {
    if (!process.env.RESEND_API_KEY) {
        throw new Error("RESEND_API_KEY is not configured");
    }

    if (!process.env.MAIL_FROM) {
        throw new Error("MAIL_FROM is not configured");
    }

    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
    const verificationUrl = new URL("/verify-email", clientUrl);

    verificationUrl.searchParams.set("token", token);

    const safeName = escapeHtml(studentName);
    const safeUrl = escapeHtml(verificationUrl.toString());

    const resend = new Resend(process.env.RESEND_API_KEY);

    const { data, error } = await resend.emails.send({
        from: process.env.MAIL_FROM,
        to: [email],
        subject: "Verify your RecordX email address",
        text: [
            `Hello ${studentName},`,
            "",
            "Please verify your email address to activate your RecordX student account.",
            "",
            verificationUrl.toString(),
            "",
            "If you did not register for RecordX, you can ignore this email."
        ].join("\n"),
        html: `
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#1e293b">
                <h2 style="color:#4338ca">Welcome to RecordX</h2>
                <p>Hello ${safeName},</p>
                <p>Please verify your email address to activate your student account.</p>
                <p>
                    <a href="${safeUrl}"
                       style="display:inline-block;background:#4f46e5;color:white;padding:12px 20px;text-decoration:none;border-radius:8px">
                        Verify Email Address
                    </a>
                </p>
                <p>If the button does not work, open this link:</p>
                <p>${safeUrl}</p>
                <p>If you did not register for RecordX, you can ignore this email.</p>
            </div>
        `
    });

    if (error) {
        console.error("Resend email delivery error:", error.message);
        throw new Error(error.message || "Unable to send verification email");
    }

    return data;
}

module.exports = { sendVerificationEmail };
