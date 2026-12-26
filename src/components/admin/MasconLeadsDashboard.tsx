"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown, ChevronLeft, ChevronRight, Download, Eye, EyeOff, FileText, Link2, Loader2, Mail, MessageCircle,
  RefreshCw, Search, Send, Trash2,
} from "lucide-react";
import { BEDROOMS, UMRAH_TIMING } from "@/lib/mascon";
import { REGIONS, REGION_LABEL, ROLE_LABEL, type Region, type Role } from "@/lib/rbac";
import { formatDate } from "./format";

interface Comment {
  _id: string;
  text: string;
  public: boolean;
  by: string;
  byName: string;
  at: string;
  emailed?: boolean;
}

interface Lead {
  _id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  familySize: string;
  travelWith: string;
  umrahTiming: string;
  withFamily: string;
  bedrooms?: string;
  luckyDraw: boolean;
  consentAccurate: boolean;
  consentTerms: boolean;
  consentContact: boolean;
  region?: Region | null;
  assignedTo?: { userid: string; name: string } | null;
  comments?: Comment[];
  createdAt: string;
}

interface Viewer {
  userid: string;
  role: Role;
  region: Region | null;
  viewAll?: boolean;
  can: { comment: boolean; assignRegion: boolean; assignPerson: boolean; export: boolean; delete: boolean };
  emailConfigured: boolean;
}

interface ListResponse {
  items: Lead[];
  total: number;
  page: number;
  pageSize: number;
  stats: { all: number; today: number; soon: number; countries: number; unassigned: number };
  countries: string[];
  viewer: Viewer;
}

export default function MasconLeadsDashboard() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState(""); // debounced
  const [country, setCountry] = useState("");
  const [timing, setTiming] = useState("");
  const [bedrooms, setBedrooms] = useState("");
  const [region, setRegion] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => setPage(1), [query, country, timing, bedrooms, region]);

  const params = useCallback(() => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (country) p.set("country", country);
    if (timing) p.set("timing", timing);
    if (bedrooms) p.set("bedrooms", bedrooms);
    if (region) p.set(region === "unassigned-person" ? "assigned" : "region", region === "unassigned-person" ? "none" : region);
    return p;
  }, [query, country, timing, bedrooms, region]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError("");
    try {
      const p = params();
      p.set("page", String(page));
      const res = await fetch(`/api/admin/mascon?${p}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load leads");
      if (id === reqId.current) setData(json);
    } catch (e) {
      if (id === reqId.current) setError(e instanceof Error ? e.message : "Could not load leads");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [params, page]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Swap one lead in the list after an edit, without reloading the page of results. */
  function replace(lead: Lead) {
    setData((d) => (d ? { ...d, items: d.items.map((x) => (x._id === lead._id ? { ...x, ...lead } : x)) } : d));
  }

  async function remove(lead: Lead) {
    if (!confirm(`Delete the entry from ${lead.name} (${lead.email})? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/mascon/${lead._id}`, { method: "DELETE" });
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error || "Could not delete the entry.");
      return;
    }
    setOpen(null);
    void load();
  }

  const viewer = data?.viewer;
  const stats = data?.stats;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const filtered = Boolean(query || country || timing || bedrooms || region);
  const isAgent = viewer?.role === "agent";
  const showRegion = (!viewer?.region || !!viewer?.viewAll) && !isAgent; // Super Admin or all-region staff

  const CARDS = [
    { label: isAgent ? "Assigned to me" : "Total entries", value: stats?.all },
    { label: "Last 24 hours", value: stats?.today },
    isAgent
      ? { label: "Countries", value: stats?.countries }
      : { label: viewer?.region ? "Not assigned to anyone" : "Waiting for a region", value: stats?.unassigned, alert: true },
    { label: "Umrah within 3 months", value: stats?.soon },
  ];

  const where = (l: Lead) => [l.city, l.country].filter(Boolean).join(", ");

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-label">
            MASCON 2026 · {isAgent ? "Assigned to you" : viewer?.region && !viewer.viewAll ? `${REGION_LABEL[viewer.region]} region` : "All regions"}
          </span>
          <h1 className="font-heading text-3xl text-maroon-ink sm:text-4xl">MASCON Leads</h1>
          <div className="divider-gold mt-5 w-20" />
        </div>
        <a href="/mascon-2026" target="_blank" rel="noreferrer" className="text-sm text-taupe underline-offset-4 hover:text-maroon-ink hover:underline">
          Open the public form ↗
        </a>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CARDS.map((c) => {
          const hot = "alert" in c && c.alert && (c.value ?? 0) > 0;
          return (
            <div key={c.label} className={`border-t-[3px] p-4 ${hot ? "border-t-copper bg-maroon" : "border-t-rosegold bg-ivory"}`}>
              <span className={`block font-display text-[10px] font-semibold uppercase tracking-[0.25em] ${hot ? "text-rosegold" : "text-dustyrose"}`}>
                {c.label}
              </span>
              <span className={`mt-2 block font-heading text-3xl ${hot ? "text-cream" : "text-copper"}`}>{c.value ?? "–"}</span>
            </div>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="mt-8 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <label className="relative flex-1 md:min-w-[18rem]">
          <span className="sr-only">Search leads</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email, phone or city"
            className="input-field !rounded-none !pl-11"
          />
        </label>
        {!isAgent && (
          <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Filter by region or assignment" className="input-field !rounded-none md:!w-52">
            {showRegion ? (
              <>
                <option value="">All regions</option>
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {REGION_LABEL[r]}
                  </option>
                ))}
                <option value="none">Waiting for a region</option>
              </>
            ) : (
              <>
                <option value="">Everyone&apos;s leads</option>
                <option value="unassigned-person">Not assigned to anyone</option>
              </>
            )}
          </select>
        )}
        <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Filter by country" className="input-field !rounded-none md:!w-48">
          <option value="">All countries</option>
          {data?.countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select value={timing} onChange={(e) => setTiming(e.target.value)} aria-label="Filter by Umrah timing" className="input-field !rounded-none md:!w-56">
          <option value="">Any Umrah timing</option>
          {UMRAH_TIMING.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} aria-label="Filter by bedroom interest" className="input-field !rounded-none md:!w-52">
          <option value="">Any bedrooms</option>
          {BEDROOMS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
          <option value="none">Not asked (early entries)</option>
        </select>
        <div className="flex gap-3">
          <button onClick={() => void load()} className="btn-outline !px-4 !py-3" aria-label="Refresh">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          {viewer?.can.export && (
            <a href={`/api/admin/mascon/export?${params()}`} className="btn-dark !px-5 !py-3">
              <Download className="h-4 w-4" /> CSV
            </a>
          )}
          {viewer?.can.export && (
            <a href={`/api/admin/mascon/export/pdf?${params()}`} className="btn-dark !px-5 !py-3">
              <FileText className="h-4 w-4" /> PDF
            </a>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-6 border border-dustyrose/30 bg-ivory px-4 py-3 text-sm text-maroon-ink">
          {error}
        </p>
      )}

      <div className="mt-6 border-t-[3px] border-t-rosegold bg-ivory">
        {!data && loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-taupe">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading leads
          </div>
        ) : data && data.items.length === 0 ? (
          <div className="px-6 py-20 text-center">
            <p className="font-heading text-xl text-maroon-ink">No entries {filtered ? "match these filters" : "yet"}</p>
            <p className="mt-2 text-sm text-taupe">
              {filtered
                ? "Try clearing the search or filters."
                : isAgent
                  ? "Leads your Region Admin assigns to you appear here."
                  : "Entries from the MASCON 2026 lucky draw form appear here."}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <table className="hidden w-full text-left text-sm lg:table">
              <thead>
                <tr className="border-b border-maroon/10 font-display text-[10px] uppercase tracking-[0.25em] text-dustyrose">
                  <th className="px-5 py-4 font-semibold">Received</th>
                  <th className="px-5 py-4 font-semibold">Name</th>
                  <th className="px-5 py-4 font-semibold">Interested in</th>
                  <th className="px-5 py-4 font-semibold">Umrah timing</th>
                  <th className="px-5 py-4 font-semibold">{showRegion ? "Region · assigned" : "Assigned to"}</th>
                  <th className="w-16 px-5 py-4" />
                </tr>
              </thead>
              <tbody>
                {data?.items.map((l) => (
                  <Fragment key={l._id}>
                    <tr
                      onClick={() => setOpen(open === l._id ? null : l._id)}
                      className="cursor-pointer border-b border-maroon/10 text-warmbrown transition-colors hover:bg-white"
                    >
                      <td className="whitespace-nowrap px-5 py-4 text-taupe">{formatDate(l.createdAt)}</td>
                      <td className="px-5 py-4">
                        <span className="block font-semibold text-maroon-ink">{l.name}</span>
                        <span className="block text-xs text-taupe">
                          {[where(l), l.travelWith || l.familySize].filter(Boolean).join(" · ")}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">{l.bedrooms || <span className="text-taupe">—</span>}</td>
                      <td className="whitespace-nowrap px-5 py-4">{l.umrahTiming}</td>
                      <td className="whitespace-nowrap px-5 py-4">
                        {showRegion && (
                          <span className={`block ${l.region ? "" : "font-semibold text-copper"}`}>
                            {l.region ? REGION_LABEL[l.region] : "Needs a region"}
                          </span>
                        )}
                        <span className={showRegion ? "block text-xs text-taupe" : ""}>{l.assignedTo?.name ?? "Not assigned"}</span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="flex items-center justify-end gap-2 text-taupe">
                          {(l.comments?.length ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs" title="Comments">
                              <MessageCircle className="h-3.5 w-3.5" />
                              {l.comments?.length}
                            </span>
                          )}
                          <ChevronDown className={`h-4 w-4 transition-transform ${open === l._id ? "rotate-180" : ""}`} />
                        </span>
                      </td>
                    </tr>
                    {open === l._id && viewer && (
                      <tr className="border-b border-maroon/10 bg-white">
                        <td colSpan={6} className="px-5 py-6">
                          <Details lead={l} viewer={viewer} onChange={replace} onDelete={() => void remove(l)} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>

            {/* Mobile cards */}
            <ul className="divide-y divide-maroon/10 lg:hidden">
              {data?.items.map((l) => (
                <li key={l._id}>
                  <button onClick={() => setOpen(open === l._id ? null : l._id)} className="w-full px-4 py-4 text-left hover:bg-white">
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-semibold text-maroon-ink">{l.name}</span>
                      <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-taupe transition-transform ${open === l._id ? "rotate-180" : ""}`} />
                    </span>
                    <span className="mt-1 block text-sm text-warmbrown">{where(l)}</span>
                    <span className="mt-1 block text-xs text-taupe">
                      {[l.bedrooms, l.umrahTiming, showRegion ? (l.region ? REGION_LABEL[l.region] : "Needs a region") : null, l.assignedTo?.name]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </button>
                  {open === l._id && viewer && (
                    <div className="bg-white px-4 pb-6">
                      <Details lead={l} viewer={viewer} onChange={replace} onDelete={() => void remove(l)} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {data && data.total > data.pageSize && (
        <div className="mt-5 flex items-center justify-between text-sm text-taupe">
          <span>
            {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} of {data.total}
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="btn-outline !px-3 !py-2 disabled:pointer-events-none disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
              className="btn-outline !px-3 !py-2 disabled:pointer-events-none disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Details({
  lead: l,
  viewer,
  onChange,
  onDelete,
}: {
  lead: Lead;
  viewer: Viewer;
  onChange: (l: Lead) => void;
  onDelete: () => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [people, setPeople] = useState<{ userid: string; name: string; role: Role }[] | null>(null);
  const [linkMsg, setLinkMsg] = useState("");

  // Region staff assign only within their own region (Super Admin: any).
  const canAssign = viewer.can.assignPerson && (viewer.role === "super_admin" || viewer.region === l.region);

  // People this lead can be assigned to (same region).
  useEffect(() => {
    if (!canAssign || !l.region) {
      setPeople(null);
      return;
    }
    let live = true;
    fetch(`/api/admin/users?assignable=1&region=${l.region}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => live && setPeople(j.items ?? []))
      .catch(() => live && setPeople([]));
    return () => {
      live = false;
    };
  }, [canAssign, l.region]);

  async function patch(change: Record<string, unknown>) {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/mascon/${l._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save");
      onChange(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function getLink(): Promise<string | null> {
    const res = await fetch(`/api/admin/mascon/${l._id}/link`, { method: "POST" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Could not get the link");
      return null;
    }
    return json.link as string;
  }

  async function copyLink() {
    const link = await getLink();
    if (!link) return;
    await navigator.clipboard?.writeText(link);
    setLinkMsg("Private link copied");
    setTimeout(() => setLinkMsg(""), 2500);
  }

  async function whatsappLink() {
    // Open the window first (popup blockers), then point it at the message once the link is ready.
    const w = window.open("", "_blank");
    const link = await getLink();
    if (!link || !w) return w?.close();
    const msg = `Assalamu Alaikum ${l.name.split(" ")[0]}, thank you for entering the Luxakari MASCON 2026 lucky draw. You can see updates on your entry here: ${link}`;
    w.location.href = `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`;
  }

  const wa = l.phone.replace(/[^\d]/g, "");
  const rows: [string, string][] = [
    ["Email", l.email],
    ["WhatsApp / Contact", l.phone],
    ["Country", l.country],
    ["City", l.city || "—"],
    ["Travelling for Umrah with", l.travelWith || "Not asked (entered before this question)"],
    ...(l.familySize ? ([["Family members", l.familySize]] as [string, string][]) : []),
    ["Umrah timing", l.umrahTiming],
    ["Travelling with family", l.withFamily],
    ["Interested in", l.bedrooms || "Not asked (entered before this question)"],
    ["Lucky draw", l.luckyDraw ? "Yes, count me in" : "No"],
    [
      "Agreements",
      [l.consentAccurate && "Info accurate", l.consentTerms && "T&Cs", l.consentContact && "OK to contact"].filter(Boolean).join(" · ") || "—",
    ],
  ];
  const small = "font-display text-[10px] font-semibold uppercase tracking-[0.2em] text-dustyrose";

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_1.1fr]">
      {/* Answers, contact buttons and assignment */}
      <div>
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className={small}>{k}</dt>
              <dd className="mt-0.5 break-words text-maroon-ink">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {wa && (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="btn-dark !px-5 !py-2.5 !text-[10px]">
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
            </a>
          )}
          <a href={`mailto:${l.email}`} className="btn-outline !px-5 !py-2.5 !text-[10px]">
            <Mail className="h-3.5 w-3.5" /> Email
          </a>
          {viewer.can.comment && (
            <>
              <button onClick={() => void copyLink()} className="inline-flex items-center gap-1.5 text-xs text-copper hover:text-maroon-ink">
                <Link2 className="h-3.5 w-3.5" /> {linkMsg || "Copy private link"}
              </button>
              {wa && (
                <button onClick={() => void whatsappLink()} className="inline-flex items-center gap-1.5 text-xs text-copper hover:text-maroon-ink">
                  <Send className="h-3.5 w-3.5" /> Send link on WhatsApp
                </button>
              )}
            </>
          )}
        </div>

        {(viewer.can.assignRegion || canAssign) && (
          <div className={`mt-6 grid gap-4 border-t border-maroon/10 pt-5 ${viewer.can.assignRegion && canAssign ? "sm:grid-cols-2" : "max-w-sm"}`}>
            {viewer.can.assignRegion && (
              <label className="block">
                <span className={small}>Region</span>
                <select
                  value={l.region ?? ""}
                  disabled={saving}
                  onChange={(e) => void patch({ region: e.target.value || null })}
                  className="input-field mt-1.5 !py-2"
                >
                  <option value="">Needs a region</option>
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {REGION_LABEL[r]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {canAssign && (
              <label className="block">
                <span className={small}>Assigned to</span>
                <select
                  value={l.assignedTo?.userid ?? ""}
                  disabled={saving || !l.region || people === null}
                  onChange={(e) => void patch({ assignedTo: e.target.value || null })}
                  className="input-field mt-1.5 !py-2"
                >
                  <option value="">{l.region ? "Not assigned" : "Set a region first"}</option>
                  {/* Keep the current assignee visible even if they're no longer in the list. */}
                  {l.assignedTo && !people?.some((p) => p.userid === l.assignedTo?.userid) && (
                    <option value={l.assignedTo.userid}>{l.assignedTo.name}</option>
                  )}
                  {people?.map((p) => (
                    <option key={p.userid} value={p.userid}>
                      {p.name} · {ROLE_LABEL[p.role]}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="mt-4 text-sm text-dustyrose">
            {error}
          </p>
        )}

        {viewer.can.delete && (
          <button onClick={onDelete} className="mt-6 inline-flex items-center gap-1.5 text-xs text-taupe hover:text-dustyrose">
            <Trash2 className="h-3.5 w-3.5" /> Delete entry
          </button>
        )}
      </div>

      {/* Comments */}
      <Comments lead={l} viewer={viewer} onChange={onChange} />
    </div>
  );
}

function Comments({ lead, viewer, onChange }: { lead: Lead; viewer: Viewer; onChange: (l: Lead) => void }) {
  const [text, setText] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const comments = [...(lead.comments ?? [])].sort((a, b) => +new Date(b.at) - +new Date(a.at));

  async function post() {
    if (!text.trim()) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(`/api/admin/mascon/${lead._id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, public: isPublic }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not post the comment");
      onChange(json.lead);
      setText("");
      setMsg(
        !isPublic
          ? "Internal note saved."
          : json.emailed
            ? `Posted. ${lead.name.split(" ")[0]} was emailed and can see it on their private page.`
            : `Posted to ${lead.name.split(" ")[0]}'s private page.${viewer.emailConfigured ? " The email could not be sent." : ""} Share the link on WhatsApp so they see it.`,
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not post the comment");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="border border-maroon/10 bg-ivory">
      <h3 className="flex items-center gap-2 border-b border-maroon/10 px-5 py-3 font-display text-[11px] font-semibold uppercase tracking-[0.25em] text-dustyrose">
        <MessageCircle className="h-4 w-4" /> Comments
        <span className="font-normal normal-case tracking-normal text-taupe">({comments.length})</span>
      </h3>

      {viewer.can.comment && (
        <div className="border-b border-maroon/10 px-5 py-4">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={3000}
            placeholder={isPublic ? `Write to ${lead.name.split(" ")[0]}…` : "Internal note for the team…"}
            className="input-field resize-y"
            aria-label="Comment"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-warmbrown">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="accent-copper" />
              Show to {lead.name.split(" ")[0]}
              {viewer.emailConfigured ? " and email them" : " on their private page"}
            </label>
            <button
              onClick={() => void post()}
              disabled={busy || !text.trim()}
              className="btn-dark !px-5 !py-2.5 !text-[10px] disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {isPublic ? "Send" : "Save note"}
            </button>
          </div>
          {msg && <p className="mt-3 text-xs text-warmbrown">{msg}</p>}
        </div>
      )}

      {comments.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-taupe">No comments yet.</p>
      ) : (
        <ol className="max-h-[26rem] divide-y divide-maroon/10 overflow-y-auto">
          {comments.map((c) => (
            <li key={c._id} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-maroon-ink">{c.byName}</span>
                <span className="flex items-center gap-2 text-taupe">
                  {c.public ? (
                    <span className="inline-flex items-center gap-1 text-copper" title="Visible to the person">
                      <Eye className="h-3.5 w-3.5" /> Shared{c.emailed ? " · emailed" : ""}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1" title="Staff only">
                      <EyeOff className="h-3.5 w-3.5" /> Internal
                    </span>
                  )}
                  · {formatDate(c.at)}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-sm text-warmbrown">{c.text}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
