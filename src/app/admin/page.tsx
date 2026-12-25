import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { bookingScope, getAdmin, leadScope } from "@/lib/admin";
import { REGIONS, REGION_LABEL, can, type Access } from "@/lib/rbac";
import { ISNA_HOT_STAGES } from "@/lib/isna";
import { BEDROOMS, UMRAH_TIMING } from "@/lib/mascon";
import { connectToDatabase } from "@/lib/mongodb";
import { Booking } from "@/models/Booking";
import { IsnaLead } from "@/models/IsnaLead";
import { MasconLead } from "@/models/MasconLead";
import StatusBadge from "@/components/admin/StatusBadge";
import { formatDate } from "@/components/admin/format";
import type { BookingStatus } from "@/types/booking";

export const dynamic = "force-dynamic";

type Row = { _id: string | null; n: number };
const DAY = 24 * 60 * 60 * 1000;

async function load(access: Access) {
  await connectToDatabase();
  const now = Date.now();
  const weekAgo = new Date(now - 7 * DAY);
  const dayAgo = new Date(now - DAY);
  // Everything below is limited to what this person may see.
  const b = bookingScope(access);
  const l = leadScope(access);
  const count = (scope: object, field: string) => [
    { $match: scope },
    { $group: { _id: `$${field}`, n: { $sum: 1 } } },
    { $sort: { n: -1 as const } },
  ];

  const [
    bookingsTotal, bookingsWeek, bookingsByStatus, bookingsByProperty, recentBookings,
    leadsTotal, leadsDay, leadsWeek, leadsByBedrooms, leadsByTiming, leadsByCountry, recentLeads,
    leadsByRegion, leadsUnassigned,
    isnaTotal, isnaHigh, isnaHot, isnaMissing,
  ] = await Promise.all([
    Booking.countDocuments(b),
    Booking.countDocuments({ ...b, createdAt: { $gte: weekAgo } }),
    Booking.aggregate<Row>(count(b, "status")),
    Booking.aggregate<Row>(count(b, "property")),
    Booking.find(b).sort({ createdAt: -1 }).limit(5).lean(),
    MasconLead.countDocuments(l),
    MasconLead.countDocuments({ ...l, createdAt: { $gte: dayAgo } }),
    MasconLead.countDocuments({ ...l, createdAt: { $gte: weekAgo } }),
    MasconLead.aggregate<Row>(count(l, "bedrooms")),
    MasconLead.aggregate<Row>(count(l, "umrahTiming")),
    MasconLead.aggregate<Row>(count(l, "country")),
    MasconLead.find(l).sort({ createdAt: -1 }).limit(5).lean(),
    MasconLead.aggregate<Row>(count(l, "region")),
    // Super Admin: no region yet. Region staff: nobody assigned yet.
    MasconLead.countDocuments(access.region ? { region: access.region, assignedTo: null } : { region: null }),
    IsnaLead.countDocuments(l),
    IsnaLead.countDocuments({ ...l, priority: "high" }),
    IsnaLead.countDocuments({ ...l, stage: { $in: ISNA_HOT_STAGES } }),
    IsnaLead.countDocuments({ $and: [l, { $or: [{ needsContact: true }, { email: "" }, { phone: "" }] }] }),
  ]);

  const status = Object.fromEntries(bookingsByStatus.map((r) => [r._id, r.n])) as Partial<Record<BookingStatus, number>>;
  const byKey = (rows: Row[]) => new Map(rows.map((r) => [r._id || "", r.n]));
  const bedrooms = byKey(leadsByBedrooms);
  const timing = byKey(leadsByTiming);

  return {
    bookings: {
      total: bookingsTotal,
      week: bookingsWeek,
      new: status.new ?? 0,
      confirmed: status.confirmed ?? 0,
      byProperty: bookingsByProperty.slice(0, 6).map((r) => ({ label: r._id || "—", n: r.n })),
      recent: recentBookings,
    },
    leads: {
      total: leadsTotal,
      day: leadsDay,
      week: leadsWeek,
      soon: timing.get("Within the next 3 months") ?? 0,
      byBedrooms: [
        ...BEDROOMS.map((b) => ({ label: b, n: bedrooms.get(b) ?? 0 })),
        ...(bedrooms.get("") ? [{ label: "Not asked (early entries)", n: bedrooms.get("") ?? 0 }] : []),
      ],
      byTiming: UMRAH_TIMING.map((t) => ({ label: t, n: timing.get(t) ?? 0 })),
      byCountry: leadsByCountry.slice(0, 6).map((r) => ({ label: r._id || "—", n: r.n })),
      byRegion: [
        ...REGIONS.map((r) => ({ label: REGION_LABEL[r], n: leadsByRegion.find((x) => x._id === r)?.n ?? 0 })),
        { label: "No region yet", n: leadsByRegion.find((x) => !x._id)?.n ?? 0 },
      ],
      unassigned: leadsUnassigned,
      recent: recentLeads,
    },
    isna: { total: isnaTotal, high: isnaHigh, hot: isnaHot, missing: isnaMissing },
  };
}

export default async function AdminOverview() {
  // The layout already blocks people without access; this stops the queries running for them too.
  const admin = await getAdmin();
  if (!admin) return null;
  const { access } = admin;

  const { bookings, leads, isna } = await load(access);
  const first = access.name.split(" ")[0];
  const showBookings = can(access, "bookings.view");
  const isAgent = access.role === "agent";
  const scopeNote = isAgent
    ? "Leads assigned to you"
    : access.region
      ? `${REGION_LABEL[access.region]} region${access.viewAll ? " · viewing all regions" : ""}`
      : "All regions";

  return (
    <div>
      <span className="section-label">Dashboard · {scopeNote}</span>
      <h1 className="font-heading text-3xl text-maroon-ink sm:text-4xl">{first ? `Welcome back, ${first}` : "Overview"}</h1>
      <div className="divider-gold mt-5 w-20" />

      {/* MASCON leads */}
      <Group title={isAgent ? "My MASCON 2026 Leads" : "MASCON 2026 Leads"} href="/admin/mascon">
        <Stat label={isAgent ? "Assigned to me" : "All entries"} value={leads.total} />
        <Stat label="Last 24 hours" value={leads.day} highlight={leads.day > 0} />
        {isAgent ? (
          <Stat label="Last 7 days" value={leads.week} />
        ) : (
          <Stat
            label={access.region ? "Not assigned to anyone" : "Waiting for a region"}
            value={leads.unassigned}
            highlight={leads.unassigned > 0}
          />
        )}
        <Stat label="Umrah within 3 months" value={leads.soon} />
      </Group>

      {/* ISNA pipeline */}
      <Group title={isAgent ? "My ISNA Leads" : "ISNA 2027 Pipeline"} href="/admin/isna">
        <Stat label={isAgent ? "Assigned to me" : "All contacts"} value={isna.total} />
        <Stat label="High priority" value={isna.high} highlight={isna.high > 0} />
        <Stat label="Availability → deposit" value={isna.hot} />
        <Stat label="Missing phone / email" value={isna.missing} />
      </Group>

      {/* Bookings */}
      {showBookings && (
        <Group title="Bookings" href="/admin/bookings">
          <Stat label="All bookings" value={bookings.total} />
          <Stat label="New · awaiting reply" value={bookings.new} highlight={bookings.new > 0} />
          <Stat label="Confirmed" value={bookings.confirmed} />
          <Stat label="Last 7 days" value={bookings.week} />
        </Group>
      )}

      <div className="mt-10 grid gap-5 xl:grid-cols-3">
        <Bars title="Leads · interested in" rows={leads.byBedrooms} total={leads.total} />
        <Bars title="Leads · Umrah timing" rows={leads.byTiming} total={leads.total} />
        {access.role === "super_admin" || !access.region || access.viewAll ? (
          <Bars title="Leads · by region" rows={leads.byRegion} total={leads.total} />
        ) : (
          <Bars title="Leads · top countries" rows={leads.byCountry} total={leads.total} />
        )}
      </div>

      <div className={`mt-5 grid gap-5 ${showBookings ? "xl:grid-cols-2" : ""}`}>
        <Panel title="Latest MASCON leads" href="/admin/mascon">
          {leads.recent.length === 0 ? (
            <Empty>No entries yet.</Empty>
          ) : (
            <ul className="divide-y divide-maroon/10">
              {leads.recent.map((l) => (
                <li key={String(l._id)} className="flex items-start justify-between gap-4 px-5 py-3.5 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-maroon-ink">{l.name}</span>
                    <span className="block truncate text-xs text-taupe">
                      {[[l.city, l.country].filter(Boolean).join(", "), l.travelWith || l.familySize].filter(Boolean).join(" · ")}
                      {l.bedrooms ? ` · ${l.bedrooms}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-taupe">{formatDate(l.createdAt.toISOString())}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {showBookings && (
        <Panel title="Latest bookings" href="/admin/bookings">
          {bookings.recent.length === 0 ? (
            <Empty>No bookings yet.</Empty>
          ) : (
            <ul className="divide-y divide-maroon/10">
              {bookings.recent.map((b) => (
                <li key={String(b._id)} className="flex items-start justify-between gap-4 px-5 py-3.5 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-maroon-ink">{b.name}</span>
                    <span className="block truncate text-xs text-taupe">
                      {b.property} · {formatDate(b.createdAt.toISOString())}
                    </span>
                  </span>
                  <StatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        )}
      </div>

      {showBookings && (
        <div className="mt-5">
          <Bars title="Bookings · by property" rows={bookings.byProperty} total={bookings.total} />
        </div>
      )}
    </div>
  );
}

function Group({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="font-heading text-xl text-maroon-ink">{title}</h2>
        <ViewAll href={href} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>
    </section>
  );
}

function Stat({ label, value, highlight = false }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`border-t-[3px] p-4 ${highlight ? "border-t-copper bg-maroon text-cream" : "border-t-rosegold bg-ivory"}`}>
      <span className={`block font-display text-[10px] font-semibold uppercase tracking-[0.25em] ${highlight ? "text-rosegold" : "text-dustyrose"}`}>
        {label}
      </span>
      <span className={`mt-2 block font-heading text-3xl ${highlight ? "text-cream" : "text-copper"}`}>{value}</span>
    </div>
  );
}

function Panel({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <section className="border-t-[3px] border-t-rosegold bg-ivory">
      <div className="flex items-center justify-between gap-4 border-b border-maroon/10 px-5 py-4">
        <h3 className="font-display text-[11px] font-semibold uppercase tracking-[0.25em] text-dustyrose">{title}</h3>
        {href && <ViewAll href={href} />}
      </div>
      {children}
    </section>
  );
}

function Bars({ title, rows, total }: { title: string; rows: { label: string; n: number }[]; total: number }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <Panel title={title}>
      {total === 0 ? (
        <Empty>No data yet.</Empty>
      ) : (
        <ul className="space-y-3 px-5 py-5">
          {rows.map((r) => (
            <li key={r.label} className="text-sm">
              <div className="flex justify-between gap-4">
                <span className="truncate text-warmbrown">{r.label}</span>
                <span className="shrink-0 font-semibold tabular-nums text-maroon-ink">
                  {r.n} <span className="font-normal text-taupe">· {Math.round((r.n / total) * 100)}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 bg-maroon/10">
                <div className="h-full bg-copper" style={{ width: `${(r.n / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ViewAll({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="flex shrink-0 items-center gap-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.2em] text-copper hover:text-maroon-ink"
    >
      View all <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-10 text-center text-sm text-taupe">{children}</p>;
}
