import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { leadScope, requireAdminApi } from "@/lib/admin";
import { leadPageUrl, newLeadToken } from "@/lib/lead-link";
import { connectToDatabase } from "@/lib/mongodb";
import { MasconLead } from "@/models/MasconLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST: the lead's private page link (created for entries from before links existed). */
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminApi("leads.comment");
  if ("response" in auth) return auth.response;
  if (!isValidObjectId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await connectToDatabase();
  const lead = await MasconLead.findOne({ _id: params.id, ...leadScope(auth.access) }).select("+token");
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!lead.token) {
    lead.token = newLeadToken();
    await lead.save();
  }
  return NextResponse.json({ link: leadPageUrl(lead.token) });
}
