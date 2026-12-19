"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Copy, KeyRound, Loader2, Plus, RefreshCw, X } from "lucide-react";
import { REGIONS, REGION_LABEL, ROLE_LABEL, needsRegion, type Region, type Role } from "@/lib/rbac";
import { formatDate } from "./format";

interface Person {
  userid: string;
  name: string;
  email: string;
  role: Role;
  region: Region | null;
  viewAll: boolean;
  active: boolean;
  source: "luxakari" | "amanavest";
  grantedByName: string;
  createdAt: string;
  lastLogin: string | null;
  manageable: boolean;
}

interface Viewer {
  userid: string;
  role: Role;
  region: Region | null;
  creatableRoles: Role[];
}

const ROLE_HELP: Record<Role, string> = {
  super_admin: "Everything, all regions; manages all users",
  region_admin: "Their region's leads and bookings; adds team members and agents",
  team: "Works their region's leads and bookings",
  agent: "Sees and comments on only the leads assigned to them",
};

export default function UsersManager() {
  const [items, setItems] = useState<Person[]>([]);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<{ title: string; email?: string; password?: string; text?: string } | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load users");
      setItems(json.items);
      setViewer(json.viewer);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function update(p: Person, change: Record<string, unknown>) {
    setBusy(p.userid);
    setError("");
    try {
      const res = await fetch(`/api/admin/users/${p.userid}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save");
      if (json.tempPassword) setNotice({ title: `New password for ${p.name}`, email: p.email, password: json.tempPassword });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy("");
    }
  }

  const regionName = (r: Region | null, role: Role) => (r ? REGION_LABEL[r] : role === "super_admin" ? "All regions" : "—");

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-label">
            Access control{viewer?.region ? ` · ${REGION_LABEL[viewer.region]}` : ""}
          </span>
          <h1 className="font-heading text-3xl text-maroon-ink sm:text-4xl">Users &amp; Access</h1>
          <div className="divider-gold mt-5 w-20" />
        </div>
        <div className="flex gap-3">
          <button onClick={() => void load()} className="btn-outline !px-4 !py-3" aria-label="Refresh">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          {viewer && viewer.creatableRoles.length > 0 && (
            <button onClick={() => setAdding(true)} className="btn-dark !px-5 !py-3">
              <Plus className="h-4 w-4" /> Add person
            </button>
          )}
        </div>
      </div>

      {/* Who can do what */}
      <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(ROLE_HELP) as Role[]).map((r) => (
          <div key={r} className="border-t-[3px] border-t-rosegold bg-ivory p-4">
            <span className="block font-display text-[10px] font-semibold uppercase tracking-[0.25em] text-dustyrose">{ROLE_LABEL[r]}</span>
            <span className="mt-1.5 block text-sm text-warmbrown">{ROLE_HELP[r]}</span>
          </div>
        ))}
      </div>

      {notice && (
        <div role="status" className="mt-6 flex items-start justify-between gap-4 border border-copper/40 bg-white px-5 py-4 text-sm">
          <div>
            <p className="font-semibold text-maroon-ink">{notice.title}</p>
            {notice.text && <p className="mt-1 text-warmbrown">{notice.text}</p>}
            {notice.password && (
              <>
                <p className="mt-2 text-warmbrown">
                  Share these sign-in details privately. The password is shown only once; they can sign in at{" "}
                  <span className="font-semibold">luxakari.com/login</span>.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <code className="bg-cream px-3 py-2 text-maroon-ink">
                    {notice.email} · {notice.password}
                  </code>
                  <button
                    onClick={() => void navigator.clipboard?.writeText(`Email: ${notice.email}\nPassword: ${notice.password}\nSign in: https://luxakari.com/login`)}
                    className="inline-flex items-center gap-1.5 text-copper hover:text-maroon-ink"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
              </>
            )}
          </div>
          <button onClick={() => setNotice(null)} aria-label="Dismiss" className="text-taupe hover:text-maroon-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-6 border border-dustyrose/30 bg-ivory px-4 py-3 text-sm text-maroon-ink">
          {error}
        </p>
      )}

      <div className="mt-6 overflow-x-auto border-t-[3px] border-t-rosegold bg-ivory">
        {loading && items.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-20 text-taupe">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading users
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-heading text-xl text-maroon-ink">No one added yet</p>
            <p className="mt-2 text-sm text-taupe">Use “Add person” to give someone access.</p>
          </div>
        ) : (
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-maroon/10 font-display text-[10px] uppercase tracking-[0.25em] text-dustyrose">
                <th className="px-5 py-4 font-semibold">Person</th>
                <th className="px-5 py-4 font-semibold">Role</th>
                <th className="px-5 py-4 font-semibold">Region</th>
                <th className="px-5 py-4 font-semibold">Status</th>
                <th className="px-5 py-4 font-semibold">Last sign-in</th>
                <th className="px-5 py-4 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {items.map((p) => {
                const roles = viewer?.creatableRoles ?? [];
                const editable = p.manageable && busy !== p.userid;
                return (
                  <tr key={p.userid} className={`border-b border-maroon/10 last:border-0 ${p.active ? "" : "opacity-60"}`}>
                    <td className="px-5 py-4">
                      <span className="block font-semibold text-maroon-ink">
                        {p.name}
                        {p.userid === viewer?.userid && <span className="ml-2 text-xs font-normal text-taupe">(you)</span>}
                      </span>
                      <span className="block text-xs text-taupe">
                        {p.email} · {p.source === "amanavest" ? "Amanavest login" : "Luxakari login"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {editable ? (
                        <select
                          value={p.role}
                          onChange={(e) => void update(p, { role: e.target.value })}
                          className="input-field !w-auto !py-2"
                          aria-label={`Role for ${p.name}`}
                        >
                          {roles.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABEL[r]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        ROLE_LABEL[p.role]
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {editable && viewer?.role === "super_admin" && needsRegion(p.role) ? (
                        <select
                          value={p.region ?? ""}
                          onChange={(e) => void update(p, { region: e.target.value })}
                          className="input-field !w-auto !py-2"
                          aria-label={`Region for ${p.name}`}
                        >
                          {REGIONS.map((r) => (
                            <option key={r} value={r}>
                              {REGION_LABEL[r]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        regionName(p.region, p.role)
                      )}
                      {editable && viewer?.role === "super_admin" && (p.role === "region_admin" || p.role === "team") ? (
                        <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-warmbrown">
                          <input
                            type="checkbox"
                            checked={p.viewAll}
                            onChange={(e) => void update(p, { viewAll: e.target.checked })}
                            className="accent-copper"
                          />
                          Can view all regions
                        </label>
                      ) : (
                        p.viewAll && p.role !== "super_admin" && <span className="mt-1 block text-xs text-taupe">Views all regions</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 font-display text-[10px] font-semibold uppercase tracking-[0.2em] ${
                          p.active ? "bg-maroon text-cream" : "border border-taupe/50 text-taupe"
                        }`}
                      >
                        {p.active ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-taupe">{p.lastLogin ? formatDate(p.lastLogin) : "Never"}</td>
                    <td className="px-5 py-4">
                      {busy === p.userid ? (
                        <Loader2 className="h-4 w-4 animate-spin text-taupe" />
                      ) : p.manageable ? (
                        <div className="flex justify-end gap-4 whitespace-nowrap text-xs">
                          {p.source === "luxakari" && (
                            <button
                              onClick={() => confirm(`Reset ${p.name}'s password?`) && void update(p, { resetPassword: true })}
                              className="inline-flex items-center gap-1 text-copper hover:text-maroon-ink"
                            >
                              <KeyRound className="h-3.5 w-3.5" /> Reset password
                            </button>
                          )}
                          <button
                            onClick={() => void update(p, { active: !p.active })}
                            className={p.active ? "text-dustyrose hover:text-maroon-ink" : "text-copper hover:text-maroon-ink"}
                          >
                            {p.active ? "Disable" : "Enable"}
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {viewer?.role === "super_admin" && (
        <p className="mt-4 text-xs text-taupe">
          Amanavest Admin and SuperAdmin accounts have Super Admin access, and Amanavest Team accounts have Team Member
          access to all regions, until you add them here with a different role or disable them.
        </p>
      )}

      {adding && viewer && (
        <AddPerson
          viewer={viewer}
          onClose={() => setAdding(false)}
          onCreated={(n) => {
            setAdding(false);
            setNotice(n);
            void load();
          }}
        />
      )}
    </div>
  );
}

function AddPerson({
  viewer,
  onClose,
  onCreated,
}: {
  viewer: Viewer;
  onClose: () => void;
  onCreated: (n: { title: string; email?: string; password?: string; text?: string }) => void;
}) {
  const [role, setRole] = useState<Role>(viewer.creatableRoles.includes("region_admin") ? "region_admin" : viewer.creatableRoles[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: f.get("name"),
          email: f.get("email"),
          phone: f.get("phone"),
          role,
          region: f.get("region"),
          viewAll: f.get("viewAll") === "on",
          password: f.get("password") || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not add this person");
      const email = String(f.get("email"));
      if (json.created === "new") {
        onCreated(
          json.tempPassword
            ? { title: `${f.get("name")} has been added`, email, password: json.tempPassword }
            : { title: `${f.get("name")} has been added`, text: "They can sign in with the password you set." },
        );
      } else {
        onCreated({ title: `${f.get("name")} has been given access`, text: json.message });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add this person");
    } finally {
      setBusy(false);
    }
  }

  const label = "mb-2 block font-display text-[10px] font-semibold uppercase tracking-[0.25em] text-gold-dark";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-maroon-ink/50 px-4 py-10" role="dialog" aria-modal="true" aria-labelledby="add-person-title">
      <form onSubmit={submit} className="w-full max-w-lg border-t-[3px] border-t-rosegold bg-ivory shadow-2xl">
        <div className="flex items-center justify-between border-b border-maroon/10 px-6 py-4">
          <h2 id="add-person-title" className="font-heading text-xl text-maroon-ink">
            Add person
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-taupe hover:text-maroon-ink">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-5 px-6 py-6">
          <fieldset>
            <legend className={label}>Role</legend>
            <div className="grid gap-2">
              {viewer.creatableRoles.map((r) => (
                <label
                  key={r}
                  className="flex cursor-pointer items-start gap-3 border border-wine/15 bg-white px-4 py-3 text-sm has-[:checked]:border-copper has-[:checked]:bg-cream"
                >
                  <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} className="mt-0.5 accent-copper" />
                  <span>
                    <span className="block font-semibold text-maroon-ink">{ROLE_LABEL[r]}</span>
                    <span className="block text-xs text-taupe">{ROLE_HELP[r]}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {needsRegion(role) &&
            (viewer.role === "super_admin" ? (
              <div>
                <label className="block">
                  <span className={label}>Region</span>
                  <select name="region" required defaultValue="" className="input-field">
                    <option value="" disabled>
                      Choose a region
                    </option>
                    {REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {REGION_LABEL[r]}
                      </option>
                    ))}
                  </select>
                </label>
                {(role === "region_admin" || role === "team") && (
                  <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-warmbrown">
                    <input type="checkbox" name="viewAll" className="accent-copper" />
                    Can also view leads and bookings in all regions
                  </label>
                )}
              </div>
            ) : (
              <p className="text-sm text-warmbrown">
                Region: <span className="font-semibold">{viewer.region ? REGION_LABEL[viewer.region] : "—"}</span>
              </p>
            ))}

          <label className="block">
            <span className={label}>Full name</span>
            <input name="name" required maxLength={120} className="input-field" />
          </label>
          <label className="block">
            <span className={label}>Email</span>
            <input name="email" type="email" required maxLength={160} className="input-field" />
          </label>
          <label className="block">
            <span className={label}>Phone (optional)</span>
            <input name="phone" type="tel" maxLength={40} className="input-field" />
          </label>
          <label className="block">
            <span className={label}>Password (optional)</span>
            <input name="password" type="text" minLength={8} autoComplete="new-password" className="input-field" placeholder="Leave empty to generate one" />
            <span className="mt-1.5 block text-xs text-taupe">
              If the email already has an Amanavest account, they&apos;ll sign in with their Amanavest password instead.
            </span>
          </label>

          {error && (
            <p role="alert" className="border border-dustyrose/40 bg-white px-4 py-3 text-sm text-maroon-ink">
              {error}
            </p>
          )}
        </div>
        <div className="flex justify-end gap-3 border-t border-maroon/10 px-6 py-4">
          <button type="button" onClick={onClose} className="btn-outline !px-5 !py-2.5 !text-[10px]">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="btn-dark !px-5 !py-2.5 !text-[10px] disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add person"}
          </button>
        </div>
      </form>
    </div>
  );
}
