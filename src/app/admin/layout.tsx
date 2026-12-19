import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { ExternalLink, ShieldAlert } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { getAdmin } from "@/lib/admin";
import { media } from "@/lib/media";
import { REGION_LABEL, ROLE_LABEL, can } from "@/lib/rbac";
import SignOutButton from "@/components/admin/SignOutButton";
import AdminTabs, { type AdminLink } from "@/components/admin/AdminTabs";

export const metadata: Metadata = {
  title: "Admin — Luxakari Hospitality Group",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login?callbackUrl=/admin");

  const admin = await getAdmin();
  const access = admin?.access ?? null;
  const allowed = !!access;
  const links: AdminLink[] = access
    ? [
        "overview",
        ...(can(access, "bookings.view") ? (["bookings"] as const) : []),
        ...(can(access, "leads.view") ? (["mascon", "isna"] as const) : []),
        ...(can(access, "users.manage") ? (["users"] as const) : []),
      ]
    : [];
  const roleLine = access
    ? `${ROLE_LABEL[access.role]}${access.region ? ` · ${REGION_LABEL[access.region]}${access.viewAll ? " · views all regions" : ""}` : access.role === "super_admin" ? "" : " · All regions"}`
    : "";

  const brand = (
    <Link href="/admin" className="flex items-center gap-3">
      <Image src={media("/images/logo-emblem.png")} alt="" width={248} height={525} className="h-10 w-auto" priority />
      <span>
        <span className="block font-heading text-base font-medium tracking-[0.3em] text-rosegold">LUXAKARI</span>
        <span className="block font-display text-[10px] font-semibold uppercase tracking-[0.3em] text-sand">Admin</span>
      </span>
    </Link>
  );

  const account = (
    <>
      <span className="block min-w-0">
        <span className="block truncate text-sm text-cream">{session.user.name}</span>
        <span className="block font-display text-[10px] uppercase tracking-[0.25em] text-sand/80">{roleLine}</span>
      </span>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Link
          href="/"
          className="flex items-center gap-1.5 whitespace-nowrap font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-sand transition-colors hover:text-rosegold"
        >
          View site <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        <SignOutButton />
      </div>
    </>
  );

  if (!allowed) {
    return (
      <div className="min-h-screen bg-cream">
        <header className="bg-maroon text-cream">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
            {brand}
            <SignOutButton />
          </div>
        </header>
        <main className="mx-auto flex max-w-xl flex-col items-start px-4 py-20 sm:px-6">
          <ShieldAlert className="h-8 w-8 text-dustyrose" />
          <span className="section-label mt-6">Restricted</span>
          <h1 className="font-heading text-3xl text-maroon-ink">Admin access only</h1>
          <div className="divider-gold mt-5 w-20" />
          <p className="mt-6 text-warmbrown">
            You&apos;re signed in as {session.user.email}, which doesn&apos;t have access to the Luxakari admin panel. Ask a
            Super Admin or your Region Admin to give you access, or sign in with a different account.
          </p>
          <div className="mt-8 flex gap-3">
            <Link href="/" className="btn-dark">
              Back to site
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream lg:flex">
      {/* Sidebar (desktop): Deep Maroon band per brand §07, pinned while the content scrolls. */}
      <aside className="hidden w-64 shrink-0 flex-col bg-maroon text-cream lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="border-b border-maroon-line px-6 py-6">{brand}</div>
        <div className="flex-1 overflow-y-auto px-3 py-6">
          <p className="mb-3 px-4 font-display text-[10px] font-semibold uppercase tracking-[0.3em] text-sand/60">Menu</p>
          <AdminTabs links={links} />
        </div>
        <div className="space-y-4 border-t border-maroon-line px-6 py-5">{account}</div>
      </aside>

      {/* Top bar (tablet and phone) */}
      <header className="bg-maroon text-cream lg:hidden">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {brand}
          <SignOutButton />
        </div>
        <div className="border-t border-maroon-line px-2 sm:px-4">
          <AdminTabs links={links} />
        </div>
      </header>

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="w-full max-w-[1400px] flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{children}</main>
        <footer className="border-t border-maroon/10">
          <div className="flex justify-between px-4 py-5 font-display text-[10px] uppercase tracking-[0.3em] text-taupe sm:px-6 lg:px-10">
            <span>Luxakari · Admin</span>
            <span>Confidential</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
