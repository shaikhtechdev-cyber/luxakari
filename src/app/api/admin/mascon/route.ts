import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/admin";
import { buildMasconFilter } from "@/lib/mascon-filter";
import { connectToDatabase } from "@/lib/mongodb";
import { MasconLead } from "@/models/MasconLead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

/** GET /api/admin/mascon?q=&country=&timing=&page= */
export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const filter = buildMasconFilter(params);

  await connectToDatabase();
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [items, total, all, today, countries, soon] = await Promise.all([
    MasconLead.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
    MasconLead.countDocuments(filter),
    MasconLead.countDocuments({}),
    MasconLead.countDocuments({ createdAt: { $gte: dayAgo } }),
    MasconLead.distinct("country"),
    MasconLead.countDocuments({ umrahTiming: "Within the next 3 months" }),
  ]);

  return NextResponse.json({
    items,
    total,
    page,
    pageSize: PAGE_SIZE,
    stats: { all, today, soon, countries: countries.length },
    countries: (countries as string[]).sort(),
  });
}

/** DELETE /api/admin/mascon?id= — remove a test or spam entry. */
export async function DELETE(request: NextRequest) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await connectToDatabase();
  await MasconLead.deleteOne({ _id: id });
  return NextResponse.json({ success: true });
}
