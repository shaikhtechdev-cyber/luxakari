"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ChevronDown, ChevronLeft, ChevronRight, Download, Loader2, Mail, MessageCircle, Phone, Plus, RefreshCw, Save,
  Search, Send, Trash2, X,
} from "lucide-react";
import {
  ISNA_EVENTS, ISNA_HOT_STAGES, ISNA_PRIORITIES, ISNA_PRIORITY_LABEL, ISNA_STAGES, ISNA_STAGE_LABEL, ISNA_VISITOR_TYPES,
  whatsappNumber, type IsnaPriority, type IsnaStage,
} from "@/lib/isna";
import { REGIONS, REGION_LABEL, ROLE_LABEL, type Region, type Role } from "@/lib/rbac";
import { formatDate } from "./format";

interface Note {
  _id: string;
  text: string;
  by: string;
  byName: string;
  at: string;
}

interface Lead {
  _id: string;
  num: number;
  event: string;
  stage: IsnaStage;
  name: string;
  phone: string;
  email: string;
  altEmails?: string[];
  actionPoint: string;
  emailSent: string;
  needsContact: boolean;
  location: string;
  apartmentType: string;
  visitorType: string;
  followUpOwner: string;
  feedback: string;
  notes: string;
  priority: IsnaPriority | null;
  referrer: string;
  region?: Region | null;
  assignedTo?: { userid: string; name: string } | null;
  comments?: Note[];
  updatedAt: string;
}

interface Viewer {
  userid: string;
  role: Role;
  region: Region | null;
  viewAll?: boolean;
  can: { comment: boolean; edit: boolean; create: boolean; assignRegion: boolean; assignPerson: boolean; export: boolean; delete: boolean };
}

interface ListResponse {
  items: Lead[];
  total: number;
  page: number;
  pageSize: number;
  stats: { all: number; high: number; hot: number; missing: number; unassigned: number; byStage: Record<IsnaStage, number> };
  owners: string[];
  viewer: Viewer;
}

const small = "font-display text-[10px] font-semibold uppercase tracking-[0.2em] text-dustyrose";

const PRIORITY_STYLE: Record<IsnaPriority, string> = {
  high: "bg-maroon text-cream",
  medium: "border border-copper/60 text-copper",
  low: "border border-taupe/40 text-taupe",
};

function PriorityTag({ p }: { p: IsnaPriority | null }) {
  if (!p) return <span className="text-taupe">—</span>;
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 font-display text-[9px] font-semibold uppercase tracking-[0.2em] ${PRIORITY_STYLE[p]}`}>
      {ISNA_PRIORITY_LABEL[p]}
    </span>
  );
}

function StageTag({ s }: { s: IsnaStage }) {
  const hot = ISNA_HOT_STAGES.includes(s);
  const dim = s === "no_action" || s === "closed";
  return (
    <span
      className={`inline-flex whitespace-nowrap px-2 py-0.5 text-xs ${
        hot ? "bg-copper/15 font-semibold text-maroon-ink" : dim ? "text-taupe" : "bg-cream text-warmbrown"
      }`}
    >
      {ISNA_STAGE_LABEL[s]}
    </span>
  );
}

export default function IsnaLeadsDashboard() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [event, setEvent] = useState("");
  const [stage, setStage] = useState("");
  const [priority, setPriority] = useState("");
  const [owner, setOwner] = useState("");
  const [region, setRegion] = useState("");
  const [missing, setMissing] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => setPage(1), [query, event, stage, priority, owner, region, missing]);

  const params = useCallback(() => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (event) p.set("event", event);
    if (stage) p.set("stage", stage);
    if (priority) p.set("priority", priority);
    if (owner) p.set("owner", owner);
    if (region) p.set(region === "unassigned-person" ? "assigned" : "region", region === "unassigned-person" ? "none" : region);
    if (missing) p.set("missing", "1");
    return p;
  }, [query, event, stage, priority, owner, region, missing]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError("");
    try {
      const p = params();
      p.set("page", String(page));
      const res = await fetch(`/api/admin/isna?${p}`, { cache: "no-store" });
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

  function replace(lead: Lead) {
    setData((d) => (d ? { ...d, items: d.items.map((x) => (x._id === lead._id ? { ...x, ...lead } : x)) } : d));
  }

  async function remove(lead: Lead) {
    if (!confirm(`Delete ${lead.name} (#${lead.num}) from the ISNA leads? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/isna/${lead._id}`, { method: "DELETE" });
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error || "Could not delete the lead.");
      return;
    }
    setOpen(null);
    void load();
  }

  const viewer = data?.viewer;
  const stats = data?.stats;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const filtered = Boolean(query || event || stage || priority || owner || region || missing);
  const isAgent = viewer?.role === "agent";
  const showRegion = (!viewer?.region || !!viewer?.viewAll) && !isAgent;

  const CARDS: { label: string; value?: number; alert?: boolean; onClick?: () => void }[] = [
    { label: isAgent ? "Assigned to me" : "Total leads", value: stats?.all },
    { label: "High priority", value: stats?.high, onClick: () => setPriority("high") },
    { label: "Availability → deposit", value: stats?.hot },
    isAgent
      ? { label: "Missing contact details", value: stats?.missing, onClick: () => setMissing(true) }
      : { label: viewer?.region ? "Not assigned to anyone" : "Waiting for a region", value: stats?.unassigned, alert: true },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-label">
            ISNA · {isAgent ? "Assigned to you" : viewer?.region && !viewer.viewAll ? `${REGION_LABEL[viewer.region]} region` : "All regions"}
          </span>
          <h1 className="font-heading text-3xl text-maroon-ink sm:text-4xl">ISNA 2027</h1>
          <div className="divider-gold mt-5 w-20" />
          <p className="mt-4 max-w-2xl text-sm text-warmbrown">
            Contacts from the ISNA convention (Detroit, Sep 2026) and leads for ISNA 2027, worked from first email to deposit.
          </p>
        </div>
        {viewer?.can.create && (
          <button onClick={() => setAdding(true)} className="btn-dark">
            <Plus className="h-4 w-4" /> Add lead
          </button>
        )}
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CARDS.map((c) => {
          const hot = c.alert && (c.value ?? 0) > 0;
          const Tag = c.onClick ? "button" : "div";
          return (
            <Tag
              key={c.label}
              onClick={c.onClick}
              className={`border-t-[3px] p-4 text-left ${hot ? "border-t-copper bg-maroon" : "border-t-rosegold bg-ivory"} ${c.onClick ? "transition-colors hover:bg-white" : ""}`}
            >
              <span className={`block font-display text-[10px] font-semibold uppercase tracking-[0.25em] ${hot ? "text-rosegold" : "text-dustyrose"}`}>
                {c.label}
              </span>
              <span className={`mt-2 block font-heading text-3xl ${hot ? "text-cream" : "text-copper"}`}>{c.value ?? "–"}</span>
            </Tag>
          );
        })}
      </div>

      {/* Pipeline: click a stage to filter */}
      {stats && (
        <div className="mt-6">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-11">
            {ISNA_STAGES.map((s) => {
              const n = stats.byStage[s] ?? 0;
              const active = stage === s;
              return (
                <button
                  key={s}
                  onClick={() => setStage(active ? "" : s)}
                  aria-pressed={active}
                  className={`border px-3 py-2 text-left transition-colors ${
                    active ? "border-maroon bg-maroon text-cream" : "border-maroon/10 bg-ivory text-warmbrown hover:bg-white"
                  } ${n === 0 && !active ? "opacity-50" : ""}`}
                >
                  <span className={`block text-[11px] ${active ? "text-sand" : "text-taupe"}`}>{ISNA_STAGE_LABEL[s]}</span>
                  <span className={`block font-heading text-xl ${active ? "text-cream" : "text-maroon-ink"}`}>{n}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="mt-6 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <label className="relative flex-1 md:min-w-[16rem]">
          <span className="sr-only">Search leads</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email, phone, notes"
            className="input-field !rounded-none !pl-11"
          />
        </label>
        <select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Filter by stage" className="input-field !rounded-none md:!w-52">
          <option value="">Any stage</option>
          {ISNA_STAGES.map((s) => (
            <option key={s} value={s}>
              {ISNA_STAGE_LABEL[s]}
            </option>
          ))}
        </select>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Filter by priority" className="input-field !rounded-none md:!w-40">
          <option value="">Any priority</option>
          {ISNA_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {ISNA_PRIORITY_LABEL[p]}
            </option>
          ))}
          <option value="none">Not set</option>
        </select>
        <select value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Filter by follow-up owner" className="input-field !rounded-none md:!w-44">
          <option value="">Any follow-up owner</option>
          {data?.owners.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
          <option value="none">No owner</option>
        </select>
        {!isAgent && (
          <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Filter by region or assignment" className="input-field !rounded-none md:!w-48">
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
        <select value={event} onChange={(e) => setEvent(e.target.value)} aria-label="Filter by event" className="input-field !rounded-none md:!w-44">
          <option value="">Both events</option>
          {ISNA_EVENTS.map((ev) => (
            <option key={ev} value={ev}>
              {ev}
            </option>
          ))}
        </select>
        <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-sm text-warmbrown">
          <input type="checkbox" checked={missing} onChange={(e) => setMissing(e.target.checked)} className="accent-copper" />
          Missing phone / email
        </label>
        <div className="flex gap-3">
          <button onClick={() => void load()} className="btn-outline !px-4 !py-3" aria-label="Refresh">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          {viewer?.can.export && (
            <a href={`/api/admin/isna/export?${params()}`} className="btn-dark !px-5 !py-3">
              <Download className="h-4 w-4" /> CSV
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
            <p className="font-heading text-xl text-maroon-ink">No leads {filtered ? "match these filters" : "yet"}</p>
            <p className="mt-2 text-sm text-taupe">
              {filtered ? "Try clearing the search or filters." : isAgent ? "Leads your Region Admin assigns to you appear here." : "Add a lead to get started."}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop: the list scrolls inside its own box with the column headings pinned. */}
            <div key={data?.page} className="scroll-thin hidden max-h-[calc(100vh-14rem)] overflow-y-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="sticky top-0 z-10 bg-ivory shadow-[0_1px_0_rgba(58,10,18,0.12)] font-display text-[10px] uppercase tracking-[0.25em] text-dustyrose">
                  <th className="w-14 px-4 py-4 font-semibold">#</th>
                  <th className="px-4 py-4 font-semibold">Name</th>
                  <th className="px-4 py-4 font-semibold">Stage</th>
                  <th className="px-4 py-4 font-semibold">Priority</th>
                  <th className="px-4 py-4 font-semibold">Follow-up</th>
                  <th className="px-4 py-4 font-semibold">{showRegion ? "Region · assigned" : "Assigned to"}</th>
                  <th className="w-14 px-4 py-4" />
                </tr>
              </thead>
              <tbody>
                {data?.items.map((l) => (
                  <Fragment key={l._id}>
                    <tr
                      onClick={() => setOpen(open === l._id ? null : l._id)}
                      className="cursor-pointer border-b border-maroon/10 align-top text-warmbrown transition-colors hover:bg-white"
                    >
                      <td className="px-4 py-4 text-taupe">
                        {l.num}
                        {l.event !== "ISNA Detroit 2026" && <span className="block text-[10px]">2027</span>}
                      </td>
                      <td className="px-4 py-4">
                        <span className="block font-semibold text-maroon-ink">{l.name}</span>
                        <span className="block text-xs text-taupe">
                          {[l.apartmentType, l.location, l.referrer && `via ${l.referrer}`].filter(Boolean).join(" · ") || "—"}
                        </span>
                        {(l.needsContact || !l.email || !l.phone) && (
                          <span className="mt-1 block text-[11px] font-semibold text-copper">
                            Missing {[!l.phone && "phone", !l.email && "email"].filter(Boolean).join(" & ") || "details"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <StageTag s={l.stage} />
                      </td>
                      <td className="px-4 py-4">
                        <PriorityTag p={l.priority} />
                      </td>
                      <td className="max-w-[16rem] px-4 py-4">
                        {l.followUpOwner && <span className="block font-semibold text-maroon-ink">{l.followUpOwner}</span>}
                        <span className="line-clamp-2 block text-xs text-taupe">{l.actionPoint || l.feedback || "—"}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        {showRegion && (
                          <span className={`block ${l.region ? "" : "font-semibold text-copper"}`}>{l.region ? REGION_LABEL[l.region] : "Needs a region"}</span>
                        )}
                        <span className={showRegion ? "block text-xs text-taupe" : ""}>{l.assignedTo?.name ?? "Not assigned"}</span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="flex items-center justify-end gap-2 text-taupe">
                          {(l.comments?.length ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs" title="Team notes">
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
                        <td colSpan={7} className="px-5 py-6">
                          <Details lead={l} viewer={viewer} owners={data?.owners ?? []} onChange={replace} onDelete={() => void remove(l)} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
            </div>

            <ul className="divide-y divide-maroon/10 lg:hidden">
              {data?.items.map((l) => (
                <li key={l._id}>
                  <button onClick={() => setOpen(open === l._id ? null : l._id)} className="w-full px-4 py-4 text-left hover:bg-white">
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-semibold text-maroon-ink">
                        <span className="mr-2 font-normal text-taupe">{l.num}</span>
                        {l.name}
                      </span>
                      <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-taupe transition-transform ${open === l._id ? "rotate-180" : ""}`} />
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-2">
                      <StageTag s={l.stage} />
                      <PriorityTag p={l.priority} />
                    </span>
                    <span className="mt-1 block text-xs text-taupe">
                      {[l.followUpOwner, showRegion ? (l.region ? REGION_LABEL[l.region] : "Needs a region") : null, l.assignedTo?.name].filter(Boolean).join(" · ")}
                    </span>
                  </button>
                  {open === l._id && viewer && (
                    <div className="bg-white px-4 pb-6">
                      <Details lead={l} viewer={viewer} owners={data?.owners ?? []} onChange={replace} onDelete={() => void remove(l)} />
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

      {adding && viewer && (
        <AddLead
          viewer={viewer}
          owners={data?.owners ?? []}
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            void load();
          }}
        />
      )}
    </div>
  );
}

type Draft = Pick<
  Lead,
  "stage" | "priority" | "name" | "phone" | "email" | "actionPoint" | "emailSent" | "needsContact" | "location" | "apartmentType" | "visitorType" | "followUpOwner" | "feedback" | "notes" | "referrer"
>;
const draftOf = (l: Lead): Draft => ({
  stage: l.stage,
  priority: l.priority,
  name: l.name,
  phone: l.phone,
  email: l.email,
  actionPoint: l.actionPoint,
  emailSent: l.emailSent,
  needsContact: l.needsContact,
  location: l.location,
  apartmentType: l.apartmentType,
  visitorType: l.visitorType,
  followUpOwner: l.followUpOwner,
  feedback: l.feedback,
  notes: l.notes,
  referrer: l.referrer,
});

function Details({
  lead: l,
  viewer,
  owners,
  onChange,
  onDelete,
}: {
  lead: Lead;
  viewer: Viewer;
  owners: string[];
  onChange: (l: Lead) => void;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(l));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [people, setPeople] = useState<{ userid: string; name: string; role: Role }[] | null>(null);

  const ownRegion = viewer.role === "super_admin" || viewer.role === "agent" || (!!viewer.region && viewer.region === l.region);
  const canEdit = viewer.can.edit && ownRegion;
  const canAssign = viewer.can.assignPerson && (viewer.role === "super_admin" || viewer.region === l.region);

  useEffect(() => setDraft(draftOf(l)), [l]);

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

  const original = draftOf(l);
  const changes = Object.fromEntries(
    (Object.keys(draft) as (keyof Draft)[]).filter((k) => draft[k] !== original[k]).map((k) => [k, draft[k]]),
  );
  const dirty = Object.keys(changes).length > 0;

  async function patch(change: Record<string, unknown>) {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch(`/api/admin/isna/${l._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save");
      onChange(json);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    if (await patch(changes)) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const wa = whatsappNumber(l.phone);
  const firstPhone = l.phone.split(/[\/,;]/)[0]?.trim();

  const text = (k: keyof Draft, label: string, opts: { list?: string; placeholder?: string } = {}) => (
    <label className="block">
      <span className={small}>{label}</span>
      <input
        value={String(draft[k] ?? "")}
        onChange={(e) => set(k, e.target.value as never)}
        list={opts.list}
        placeholder={opts.placeholder}
        disabled={!canEdit}
        className="input-field mt-1.5 !py-2 disabled:bg-transparent disabled:text-maroon-ink"
      />
    </label>
  );
  const area = (k: "feedback" | "notes", label: string) => (
    <label className="block sm:col-span-2">
      <span className={small}>{label}</span>
      <textarea
        value={draft[k]}
        onChange={(e) => set(k, e.target.value)}
        rows={3}
        disabled={!canEdit}
        className="input-field mt-1.5 resize-y !py-2 disabled:bg-transparent disabled:text-maroon-ink"
      />
    </label>
  );

  return (
    <div className="grid gap-8 xl:grid-cols-[1.3fr_1fr]">
      <div>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          {wa && (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="btn-dark !px-5 !py-2.5 !text-[10px]">
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
            </a>
          )}
          {firstPhone && (
            <a href={`tel:${firstPhone.replace(/[^\d+]/g, "")}`} className="btn-outline !px-5 !py-2.5 !text-[10px]">
              <Phone className="h-3.5 w-3.5" /> Call
            </a>
          )}
          {l.email && (
            <a href={`mailto:${l.email}`} className="btn-outline !px-5 !py-2.5 !text-[10px]">
              <Mail className="h-3.5 w-3.5" /> Email
            </a>
          )}
          <span className="text-xs text-taupe">
            {l.event} · #{l.num} · updated {formatDate(l.updatedAt)}
          </span>
        </div>

        {!canEdit && viewer.can.edit && (
          <p className="mb-4 text-xs text-taupe">This lead belongs to another region: you can read it and add team notes.</p>
        )}

        {!canEdit ? (
          <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            {(
              [
                ["Stage", ISNA_STAGE_LABEL[l.stage]],
                ["Priority", l.priority ? ISNA_PRIORITY_LABEL[l.priority] : ""],
                ["Follow-up owner", l.followUpOwner],
                ["Next action", l.actionPoint],
                ["Phone", l.phone],
                ["Email", [l.email, ...(l.altEmails ?? [])].filter(Boolean).join(" · ")],
                ["Email sent?", l.emailSent],
                ["Location", l.location],
                ["Type of apartment", l.apartmentType],
                ["Visitor type", l.visitorType],
                ["Referrer / initial contact", l.referrer],
                ["Follow-up feedback", l.feedback, true],
                ["Detailed notes", l.notes, true],
              ] as [string, string, boolean?][]
            ).map(([k, v, wide]) => (
              <div key={k} className={wide ? "sm:col-span-2" : ""}>
                <dt className={small}>{k}</dt>
                <dd className="mt-0.5 whitespace-pre-line break-words text-maroon-ink">{v || <span className="text-taupe">—</span>}</dd>
              </div>
            ))}
          </dl>
        ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={small}>Stage</span>
            <select value={draft.stage} disabled={!canEdit} onChange={(e) => set("stage", e.target.value as IsnaStage)} className="input-field mt-1.5 !py-2">
              {ISNA_STAGES.map((s) => (
                <option key={s} value={s}>
                  {ISNA_STAGE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={small}>Priority</span>
            <select
              value={draft.priority ?? ""}
              disabled={!canEdit}
              onChange={(e) => set("priority", (e.target.value || null) as IsnaPriority | null)}
              className="input-field mt-1.5 !py-2"
            >
              <option value="">Not set</option>
              {ISNA_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {ISNA_PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
          {text("followUpOwner", "Follow-up owner", { list: "isna-owners", placeholder: "e.g. SS" })}
          {text("actionPoint", "Next action")}
          {text("name", "Name")}
          {text("phone", "Phone")}
          {text("email", "Email")}
          {text("emailSent", "Email sent?")}
          {text("location", "Location")}
          {text("apartmentType", "Type of apartment", { placeholder: "e.g. 2 bedroom" })}
          <label className="block">
            <span className={small}>Visitor type</span>
            <select value={draft.visitorType} disabled={!canEdit} onChange={(e) => set("visitorType", e.target.value)} className="input-field mt-1.5 !py-2">
              <option value="">Not set</option>
              {ISNA_VISITOR_TYPES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
              {draft.visitorType && !(ISNA_VISITOR_TYPES as readonly string[]).includes(draft.visitorType) && (
                <option value={draft.visitorType}>{draft.visitorType}</option>
              )}
            </select>
          </label>
          {text("referrer", "Referrer / initial contact")}
          {area("feedback", "Follow-up feedback")}
          {area("notes", "Detailed notes")}
          {(l.altEmails?.length ?? 0) > 0 && (
            <div className="sm:col-span-2">
              <span className={small}>Other emails noted</span>
              <p className="mt-1 break-words text-sm text-maroon-ink">{l.altEmails?.join(" · ")}</p>
            </div>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-sm text-warmbrown sm:col-span-2">
            <input
              type="checkbox"
              checked={draft.needsContact}
              disabled={!canEdit}
              onChange={(e) => set("needsContact", e.target.checked)}
              className="accent-copper"
            />
            Still need to get their phone or email
          </label>
        </div>
        )}
        <datalist id="isna-owners">
          {owners.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>

        {canEdit && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button onClick={() => void save()} disabled={!dirty || saving} className="btn-dark !px-5 !py-2.5 !text-[10px] disabled:opacity-50">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save changes
            </button>
            {dirty && (
              <button onClick={() => setDraft(draftOf(l))} className="text-xs text-taupe hover:text-maroon-ink">
                Undo
              </button>
            )}
            {saved && <span className="text-xs text-copper">Saved</span>}
          </div>
        )}

        {(viewer.can.assignRegion || canAssign) && (
          <div className={`mt-6 grid gap-4 border-t border-maroon/10 pt-5 ${viewer.can.assignRegion && canAssign ? "sm:grid-cols-2" : "max-w-sm"}`}>
            {viewer.can.assignRegion && (
              <label className="block">
                <span className={small}>Region</span>
                <select value={l.region ?? ""} disabled={saving} onChange={(e) => void patch({ region: e.target.value || null })} className="input-field mt-1.5 !py-2">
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
            <Trash2 className="h-3.5 w-3.5" /> Delete lead
          </button>
        )}
      </div>

      <TeamNotes lead={l} viewer={viewer} onChange={onChange} />
    </div>
  );
}

function TeamNotes({ lead, viewer, onChange }: { lead: Lead; viewer: Viewer; onChange: (l: Lead) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const notes = [...(lead.comments ?? [])].sort((a, b) => +new Date(b.at) - +new Date(a.at));

  async function post() {
    if (!text.trim()) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(`/api/admin/isna/${lead._id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save the note");
      onChange(json.lead);
      setText("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not save the note");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="h-fit border border-maroon/10 bg-ivory">
      <h3 className="flex items-center gap-2 border-b border-maroon/10 px-5 py-3 font-display text-[11px] font-semibold uppercase tracking-[0.25em] text-dustyrose">
        <MessageCircle className="h-4 w-4" /> Team notes
        <span className="font-normal normal-case tracking-normal text-taupe">({notes.length} · staff only)</span>
      </h3>
      {viewer.can.comment && (
        <div className="border-b border-maroon/10 px-5 py-4">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={3000}
            placeholder="e.g. Called, wants 3-bed videos; call back Sunday"
            className="input-field resize-y"
            aria-label="Team note"
          />
          <div className="mt-3 flex items-center justify-end">
            <button onClick={() => void post()} disabled={busy || !text.trim()} className="btn-dark !px-5 !py-2.5 !text-[10px] disabled:opacity-50">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Add note
            </button>
          </div>
          {msg && <p className="mt-3 text-xs text-dustyrose">{msg}</p>}
        </div>
      )}
      {notes.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-taupe">No team notes yet.</p>
      ) : (
        <ol className="max-h-[28rem] divide-y divide-maroon/10 overflow-y-auto">
          {notes.map((c) => (
            <li key={c._id} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-maroon-ink">{c.byName}</span>
                <span className="text-taupe">{formatDate(c.at)}</span>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-sm text-warmbrown">{c.text}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function AddLead({ viewer, owners, onClose, onCreated }: { viewer: Viewer; owners: string[]; onClose: () => void; onCreated: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const body = Object.fromEntries(f.entries());
      const res = await fetch("/api/admin/isna", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, priority: body.priority || null }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not add the lead");
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the lead");
    } finally {
      setBusy(false);
    }
  }

  const label = "mb-2 block font-display text-[10px] font-semibold uppercase tracking-[0.25em] text-gold-dark";
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-maroon-ink/50 px-4 py-10" role="dialog" aria-modal="true" aria-labelledby="add-isna-title">
      <form onSubmit={submit} className="w-full max-w-2xl border-t-[3px] border-t-rosegold bg-ivory shadow-2xl">
        <div className="flex items-center justify-between border-b border-maroon/10 px-6 py-4">
          <h2 id="add-isna-title" className="font-heading text-xl text-maroon-ink">
            Add ISNA lead
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-taupe hover:text-maroon-ink">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="grid gap-5 px-6 py-6 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className={label}>Full name</span>
            <input name="name" required maxLength={160} className="input-field" />
          </label>
          <label className="block">
            <span className={label}>Phone</span>
            <input name="phone" maxLength={80} className="input-field" />
          </label>
          <label className="block">
            <span className={label}>Email</span>
            <input name="email" type="email" maxLength={160} className="input-field" />
          </label>
          <label className="block">
            <span className={label}>Event</span>
            <select name="event" defaultValue="ISNA 2027" className="input-field">
              {ISNA_EVENTS.map((ev) => (
                <option key={ev} value={ev}>
                  {ev}
                </option>
              ))}
            </select>
          </label>
          {viewer.role === "super_admin" ? (
            <label className="block">
              <span className={label}>Region</span>
              <select name="region" defaultValue="us_canada" className="input-field">
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {REGION_LABEL[r]}
                  </option>
                ))}
                <option value="">Decide later</option>
              </select>
            </label>
          ) : (
            <p className="self-end pb-3 text-sm text-warmbrown">
              Region: <span className="font-semibold">{viewer.region ? REGION_LABEL[viewer.region] : "—"}</span>
            </p>
          )}
          <label className="block">
            <span className={label}>Stage</span>
            <select name="stage" defaultValue="email" className="input-field">
              {ISNA_STAGES.map((s) => (
                <option key={s} value={s}>
                  {ISNA_STAGE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={label}>Priority</span>
            <select name="priority" defaultValue="" className="input-field">
              <option value="">Not set</option>
              {ISNA_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {ISNA_PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={label}>Follow-up owner</span>
            <input name="followUpOwner" list="isna-owners-add" maxLength={80} className="input-field" />
            <datalist id="isna-owners-add">
              {owners.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className={label}>Referrer / met by</span>
            <input name="referrer" maxLength={160} className="input-field" />
          </label>
          <label className="block">
            <span className={label}>Location</span>
            <input name="location" maxLength={200} className="input-field" />
          </label>
          <label className="block">
            <span className={label}>Type of apartment</span>
            <input name="apartmentType" maxLength={200} placeholder="e.g. 2 bedroom" className="input-field" />
          </label>
          <label className="block sm:col-span-2">
            <span className={label}>Notes</span>
            <textarea name="notes" rows={3} maxLength={3000} className="input-field resize-y" />
          </label>
        </div>
        {error && (
          <p role="alert" className="px-6 pb-2 text-sm text-dustyrose">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 border-t border-maroon/10 px-6 py-4">
          <button type="button" onClick={onClose} className="btn-outline">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="btn-dark disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add lead
          </button>
        </div>
      </form>
    </div>
  );
}
