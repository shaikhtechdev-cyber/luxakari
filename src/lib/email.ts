import nodemailer, { type Transporter } from "nodemailer";

/**
 * Transactional email: MASCON entry confirmations and lead comments.
 *
 * Tries Brevo's HTTP API (BREVO_API_KEY) first, then SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER,
 * SMTP_PASS), or Resend's HTTP API if only RESEND_API_KEY is set. EMAIL_FROM must be a sender verified with the
 * provider. Without either, emails are skipped and people see comments on their private page.
 */
const smtpConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const fromAddress = () => process.env.EMAIL_FROM || process.env.SMTP_FROM || "";

export function emailConfigured(): boolean {
  return Boolean(fromAddress() && (process.env.BREVO_API_KEY || smtpConfigured() || process.env.RESEND_API_KEY));
}

/** "Name <email>" → { name, email } for APIs that want them apart. */
function parseFrom(from: string): { name?: string; email: string } {
  const m = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { name: m[1] || undefined, email: m[2] } : { email: from.trim() };
}

/** Brevo's HTTP API (port 443), which works where SMTP ports are blocked. */
async function sendViaBrevoApi(opts: { to: string; subject: string; html: string; replyTo?: string }): Promise<boolean> {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY as string, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: parseFrom(fromAddress()),
      to: [{ email: opts.to }],
      subject: opts.subject,
      htmlContent: opts.html,
      ...(opts.replyTo ? { replyTo: { email: opts.replyTo } } : {}),
    }),
  });
  if (!res.ok) console.error("[email] Brevo API send failed", res.status, await res.text().catch(() => ""));
  return res.ok;
}

let transporter: Transporter | null = null;
function smtp(): Transporter {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465, // 587 upgrades with STARTTLS
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      // Fail fast (default is 2 minutes) so a blocked port doesn't hold up the form or a comment.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return transporter;
}

export async function sendEmail(opts: { to: string; subject: string; html: string; replyTo?: string }): Promise<boolean> {
  if (!emailConfigured()) return false;
  const replyTo = opts.replyTo ?? process.env.EMAIL_REPLY_TO ?? undefined;
  try {
    // Brevo API first (HTTPS); if it's missing or fails, fall back to SMTP.
    if (process.env.BREVO_API_KEY && (await sendViaBrevoApi({ ...opts, replyTo }).catch(() => false))) return true;
    if (smtpConfigured()) {
      await smtp().sendMail({ from: fromAddress(), to: opts.to, subject: opts.subject, html: opts.html, replyTo });
      return true;
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: fromAddress(), to: [opts.to], subject: opts.subject, html: opts.html, reply_to: replyTo }),
    });
    if (!res.ok) console.error("[email] send failed", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (err) {
    console.error("[email] send failed", err);
    return false;
  }
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Simple brand-styled email body. `body` must already be escaped HTML. */
export function brandEmail(title: string, body: string, cta?: { label: string; href: string }): string {
  const button = cta
    ? `<p style="margin:28px 0 0"><a href="${cta.href}" style="background:#3A0A12;color:#F4EDE4;text-decoration:none;padding:12px 26px;border-radius:999px;font-size:12px;letter-spacing:2px;text-transform:uppercase;font-family:Arial,sans-serif">${escapeHtml(cta.label)}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#EDE6DB;font-family:Arial,sans-serif;color:#4A2A22">
<div style="max-width:560px;margin:0 auto;padding:32px 16px">
<div style="background:#3A0A12;padding:20px 28px;color:#C98A6B;letter-spacing:6px;font-family:Georgia,serif;font-size:18px">LUXAKARI</div>
<div style="background:#FBF7F2;padding:32px 28px;border-top:3px solid #C98A6B">
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-weight:normal;color:#3A0A12;font-size:22px">${escapeHtml(title)}</h1>
<div style="font-size:15px;line-height:1.6">${body}</div>${button}
</div>
<p style="font-size:11px;color:#8A7A70;text-align:center;margin-top:18px">Luxakari Hospitality Group · connect@luxakari.com</p>
</div></body></html>`;
}
