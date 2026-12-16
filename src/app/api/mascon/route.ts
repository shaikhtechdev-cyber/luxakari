import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { BEDROOMS, FAMILY_SIZES, UMRAH_TIMING, WITH_FAMILY } from "@/lib/mascon";
import { MasconLead } from "@/models/MasconLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const oneOf = (v: unknown, list: readonly string[]) => list.includes(String(v)) ? String(v) : "";

/** Public MASCON 2026 lucky-draw registration. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));

    // Honeypot: real visitors never fill the hidden "website" field.
    if (body.website) return NextResponse.json({ success: true }, { status: 201 });

    const lead = {
      name: str(body.name, 120),
      email: str(body.email, 160).toLowerCase(),
      phone: str(body.phone, 40),
      country: str(body.country, 80),
      city: str(body.city, 80),
      familySize: oneOf(body.familySize, FAMILY_SIZES),
      umrahTiming: oneOf(body.umrahTiming, UMRAH_TIMING),
      withFamily: oneOf(body.withFamily, WITH_FAMILY),
      bedrooms: oneOf(body.bedrooms, BEDROOMS),
      luckyDraw: body.luckyDraw === true,
      consentAccurate: body.consentAccurate === true,
      consentTerms: body.consentTerms === true,
      consentContact: body.consentContact === true,
    };

    if (!lead.name || !lead.email || !lead.phone || !lead.country) {
      return NextResponse.json({ error: "Please fill in your name, email, WhatsApp number and country." }, { status: 400 });
    }
    if (!EMAIL.test(lead.email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (!lead.familySize || !lead.umrahTiming || !lead.withFamily || !lead.bedrooms) {
      return NextResponse.json({ error: "Please answer all the Umrah & family travel questions." }, { status: 400 });
    }
    if (!lead.luckyDraw || !lead.consentAccurate || !lead.consentTerms || !lead.consentContact) {
      return NextResponse.json({ error: "Please confirm the lucky draw entry and all three agreements." }, { status: 400 });
    }

    await connectToDatabase();
    if (await MasconLead.exists({ email: lead.email })) {
      return NextResponse.json({ error: "This email address is already registered for the lucky draw." }, { status: 409 });
    }
    await MasconLead.create(lead);

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err: unknown) {
    if ((err as { code?: number })?.code === 11000) {
      return NextResponse.json({ error: "This email address is already registered for the lucky draw." }, { status: 409 });
    }
    console.error("[mascon] create failed", err);
    return NextResponse.json({ error: "Could not save your entry. Please try again." }, { status: 500 });
  }
}
