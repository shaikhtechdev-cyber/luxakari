"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Download, Loader2, RefreshCw, Search, Trash2 } from "lucide-react";
import { BEDROOMS, UMRAH_TIMING } from "@/lib/mascon";
import { formatDate } from "./format";

interface Lead {
  _id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  familySize: string;
  umrahTiming: string;
  withFamily: string;
  bedrooms?: string;
  luckyDraw: boolean;
  consentAccurate: boolean;
  consentTerms: boolean;
  consentContact: boolean;
  createdAt: string;
}

interface ListResponse {
  items: Lead[];
  total: number;
  page: number;
  pageSize: number;
  stats: { all: number; today: number; soon: number; countries: number };
  countries: string[];
}

export default function MasconLeadsDashboard() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState(""); // debounced
  const [country, setCountry] = useState("");
  const [timing, setTiming] = useState("");
  const [bedrooms, setBedrooms] = useState("");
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

  useEffect(() => setPage(1), [query, country, timing, bedrooms]);

  const params = useCallback(() => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (country) p.set("country", country);
    if (timing) p.set("timing", timing);
    if (bedrooms) p.set("bedrooms", bedrooms);
    return p;
  }, [query, country, timing, bedrooms]);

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

  async function remove(lead: Lead) {
    if (!confirm(`Delete the entry from ${lead.name} (${lead.email})? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/mascon?id=${lead._id}`, { method: "DELETE" });
    if (!res.ok) {
      setError("Could not delete the entry.");
      return;
    }
    setOpen(null);
    void load();
  }

  const stats = data?.stats;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const filtered = Boolean(query || country || timing || bedrooms);

  const CARDS = [
    { label: "Total entries", value: stats?.all },
    { label: "Last 24 hours", value: stats?.today },
    { label: "Umrah within 3 months", value: stats?.soon },
    { label: "Countries", value: stats?.countries },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-label">MASCON 2026 · Lucky Draw</span>
          <h1 className="font-heading text-3xl text-maroon-ink sm:text-4xl">MASCON Leads</h1>
          <div className="divider-gold mt-5 w-20" />
        </div>
        <a href="/events/mascon2026" target="_blank" rel="noreferrer" className="text-sm text-taupe underline-offset-4 hover:text-maroon-ink hover:underline">
          Open the public form ↗
        </a>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CARDS.map((c) => (
          <div key={c.label} className="border-t-[3px] border-t-rosegold bg-ivory p-4">
            <span className="block font-display text-[10px] font-semibold uppercase tracking-[0.25em] text-dustyrose">{c.label}</span>
            <span className="mt-2 block font-heading text-3xl text-copper">{c.value ?? "–"}</span>
          </div>
        ))}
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
        <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Filter by country" className="input-field !rounded-none md:!w-56">
          <option value="">All countries</option>
          {data?.countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select value={timing} onChange={(e) => setTiming(e.target.value)} aria-label="Filter by Umrah timing" className="input-field !rounded-none md:!w-60">
          <option value="">Any Umrah timing</option>
          {UMRAH_TIMING.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} aria-label="Filter by bedroom interest" className="input-field !rounded-none md:!w-56">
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
          <a href={`/api/admin/mascon/export?${params()}`} className="btn-dark !px-5 !py-3">
            <Download className="h-4 w-4" /> CSV
          </a>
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
              {filtered ? "Try clearing the search or filters." : "Entries from the MASCON 2026 lucky draw form appear here."}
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
                  <th className="px-5 py-4 font-semibold">Location</th>
                  <th className="px-5 py-4 font-semibold">Family</th>
                  <th className="px-5 py-4 font-semibold">Umrah timing</th>
                  <th className="px-5 py-4 font-semibold">Interested in</th>
                  <th className="w-10 px-5 py-4" />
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
                          {l.email} · {l.phone}
                        </span>
                      </td>
                      <td className="px-5 py-4">{[l.city, l.country].filter(Boolean).join(", ")}</td>
                      <td className="whitespace-nowrap px-5 py-4">{l.familySize}</td>
                      <td className="whitespace-nowrap px-5 py-4">{l.umrahTiming}</td>
                      <td className="whitespace-nowrap px-5 py-4">{l.bedrooms || <span className="text-taupe">—</span>}</td>
                      <td className="px-5 py-4">
                        <ChevronDown className={`h-4 w-4 text-taupe transition-transform ${open === l._id ? "rotate-180" : ""}`} />
                      </td>
                    </tr>
                    {open === l._id && (
                      <tr className="border-b border-maroon/10 bg-white">
                        <td colSpan={7} className="px-5 py-5">
                          <Details lead={l} onDelete={() => void remove(l)} />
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
                    <span className="mt-1 block text-sm text-warmbrown">{[l.city, l.country].filter(Boolean).join(", ")}</span>
                    <span className="mt-1 block text-xs text-taupe">
                      {l.familySize} · {l.umrahTiming}
                      {l.bedrooms ? ` · ${l.bedrooms}` : ""} · {formatDate(l.createdAt)}
                    </span>
                  </button>
                  {open === l._id && (
                    <div className="bg-white px-4 pb-5">
                      <Details lead={l} onDelete={() => void remove(l)} />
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

function Details({ lead: l, onDelete }: { lead: Lead; onDelete: () => void }) {
  const wa = l.phone.replace(/[^\d]/g, "");
  const rows: [string, string][] = [
    ["Email", l.email],
    ["WhatsApp / Contact", l.phone],
    ["Country", l.country],
    ["City", l.city || "—"],
    ["Family members", l.familySize],
    ["Umrah timing", l.umrahTiming],
    ["Travelling with family", l.withFamily],
    ["Interested in", l.bedrooms || "Not asked (entered before this question)"],
    ["Lucky draw", l.luckyDraw ? "Yes, count me in" : "No"],
    [
      "Agreements",
      [l.consentAccurate && "Info accurate", l.consentTerms && "T&Cs", l.consentContact && "OK to contact"].filter(Boolean).join(" · ") || "—",
    ],
  ];
  return (
    <div>
      <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="font-display text-[10px] font-semibold uppercase tracking-[0.2em] text-dustyrose">{k}</dt>
            <dd className="mt-0.5 break-words text-maroon-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap gap-3">
        {wa && (
          <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="btn-dark !px-5 !py-2.5 !text-[10px]">
            WhatsApp
          </a>
        )}
        <a href={`mailto:${l.email}`} className="btn-outline !px-5 !py-2.5 !text-[10px]">
          Email
        </a>
        <button onClick={onDelete} className="ml-auto inline-flex items-center gap-1.5 text-xs text-taupe hover:text-dustyrose">
          <Trash2 className="h-3.5 w-3.5" /> Delete entry
        </button>
      </div>
    </div>
  );
}
