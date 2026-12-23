import { escapeHtml } from "@/lib/email";

/**
 * Link to the report PDF sent to everyone who submits the MASCON form.
 * /ksa/report/madinah-jan-2027 redirects to the PDF in public/reports (see next.config.mjs).
 * Set MASCON_REPORT_URL to override; an empty value leaves out the download button.
 */
export const MASCON_REPORT_URL = process.env.MASCON_REPORT_URL ?? "https://luxakari.com/ksa/report/madinah-jan-2027";

const CLOUD = "https://res.cloudinary.com/df5umo2bu/image/upload";
const LOGO = `${CLOUD}/f_png,w_260/luxakari/images/logo-horizontal.png`;
const BANNER = `${CLOUD}/c_fill,w_1120,h_340,g_center,f_jpg,q_auto/luxakari/images/madinah.jpg`;

const FONT = "'Montserrat','Helvetica Neue',Helvetica,Arial,sans-serif";
const INK = "#3A0A12";

/** "Thank you for your interest" email for MASCON form entries. */
export function masconThankYouEmail(opts: { name: string; entryLink: string; reportUrl?: string }): string {
  const report = opts.reportUrl ?? MASCON_REPORT_URL;
  const sub = report
    ? `<a href="${escapeHtml(report)}" style="color:${INK};text-decoration:none">Download your report</a>`
    : "Your lucky draw entry is confirmed";
  const button = report
    ? `<tr><td style="padding:28px 0 0"><a href="${escapeHtml(report)}" style="display:inline-block;background:${INK};color:#F4EDE4;text-decoration:none;padding:14px 30px;border-radius:999px;font-family:${FONT};font-size:12px;letter-spacing:2px;text-transform:uppercase">Download report (PDF)</a></td></tr>`
    : "";

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400&display=swap" rel="stylesheet">
<title>Thank you for your interest</title></head>
<body style="margin:0;padding:0;background:#ffffff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff">
<tr><td align="center" style="padding:36px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;font-family:${FONT};color:${INK}">
  <tr><td style="padding:0 0 40px"><img src="${LOGO}" width="130" alt="Luxakari Hospitality Group" style="display:block;border:0;width:130px;height:auto"></td></tr>
  <tr><td style="font-size:38px;line-height:1.15;font-weight:300;color:${INK}">Thank you for your interest</td></tr>
  <tr><td style="padding:12px 0 0;font-size:18px;font-weight:400;color:${INK}">${sub}</td></tr>
  <tr><td style="padding:30px 0 0"><img src="${BANNER}" width="560" alt="Al-Masjid an-Nabawi, Madinah" style="display:block;border:0;width:100%;max-width:560px;height:auto"></td></tr>
  ${button}
  <tr><td style="padding:28px 0 0;font-size:15px;line-height:1.65;color:#4A2A22">
    <p style="margin:0 0 12px">Dear ${escapeHtml(opts.name)},</p>
    <p style="margin:0 0 12px">Thank you for visiting Luxakari at MASCON 2026. Your entry for the Luxakari Family Umrah / Lux Ziyara lucky draw has been received. Best of luck!</p>
    <p style="margin:0">Our team may leave you updates about your entry. You can see them at any time on your <a href="${escapeHtml(opts.entryLink)}" style="color:#A8664A">private page</a>.</p>
  </td></tr>
  <tr><td style="padding:36px 0 0;border-bottom:1px solid #E8DDD2"></td></tr>
  <tr><td style="padding:16px 0 0;font-size:11px;color:#8A7A70">Luxakari Hospitality Group · connect@luxakari.com</td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}
