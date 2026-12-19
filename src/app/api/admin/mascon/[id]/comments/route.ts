import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { leadScope, requireAdminApi } from "@/lib/admin";
import { brandEmail, escapeHtml, sendEmail } from "@/lib/email";
import { leadPageUrl, newLeadToken } from "@/lib/lead-link";
import { connectToDatabase } from "@/lib/mongodb";
import { MasconLead } from "@/models/MasconLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

/**
 * POST { text, public? } adds a comment to a lead. Public comments (the default) appear on the
 * person's private page and are emailed to them; internal notes are visible to staff only.
 */
export async function POST(request: Request, { params }: Ctx) {
  const auth = await requireAdminApi("leads.comment");
  if ("response" in auth) return auth.response;
  const { access } = auth;
  if (!isValidObjectId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const text = String(body.text ?? "").trim().slice(0, 3000);
  const isPublic = body.public !== false;
  if (!text) return NextResponse.json({ error: "Write a comment first." }, { status: 400 });

  await connectToDatabase();
  const lead = await MasconLead.findOne({ _id: params.id, ...leadScope(access) }).select("+token");
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!lead.token) lead.token = newLeadToken(); // entries from before private links existed
  const comment = { text, public: isPublic, by: access.userid, byName: access.name || "Luxakari team", at: new Date(), emailed: false };

  if (isPublic) {
    comment.emailed = await sendEmail({
      to: lead.email,
      subject: "An update on your Luxakari MASCON 2026 entry",
      html: brandEmail(
        "You have a new update",
        `<p>Dear ${escapeHtml(lead.name)},</p>
<p>${escapeHtml(comment.byName)} from Luxakari left you a message:</p>
<blockquote style="margin:16px 0;padding:12px 16px;border-left:3px solid #C98A6B;background:#F4EDE4;white-space:pre-line">${escapeHtml(text)}</blockquote>`,
        { label: "View my entry", href: leadPageUrl(lead.token) },
      ),
      replyTo: access.email || undefined,
    });
  }

  // Add the comment atomically so two staff commenting at once don't overwrite each other.
  const updated = await MasconLead.findByIdAndUpdate(
    lead._id,
    { $push: { comments: comment }, ...(lead.isModified("token") ? { $set: { token: lead.token } } : {}) },
    { new: true },
  ).lean();
  return NextResponse.json({ lead: updated, emailed: comment.emailed });
}
