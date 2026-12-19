import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { leadScope, requireAdminApi } from "@/lib/admin";
import { connectToDatabase } from "@/lib/mongodb";
import { IsnaLead } from "@/models/IsnaLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST { text }: add a team note to an ISNA lead (staff only; never shown to the contact). */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminApi("leads.comment");
  if ("response" in auth) return auth.response;
  const { access } = auth;
  if (!isValidObjectId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const text = String(body.text ?? "").trim().slice(0, 3000);
  if (!text) return NextResponse.json({ error: "Write a note first." }, { status: 400 });

  await connectToDatabase();
  const comment = { text, by: access.userid, byName: access.name || "Luxakari team", at: new Date() };
  // Atomic push, scoped so people only note leads they can see.
  const lead = await IsnaLead.findOneAndUpdate(
    { _id: params.id, ...leadScope(access) },
    { $push: { comments: comment } },
    { new: true },
  ).lean();
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ lead });
}
