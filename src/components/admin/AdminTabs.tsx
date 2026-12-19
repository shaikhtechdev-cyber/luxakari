"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, Handshake, LayoutDashboard, UserCog, Users } from "lucide-react";

export type AdminLink = "overview" | "bookings" | "mascon" | "isna" | "users";

const LINKS: Record<AdminLink, { href: string; label: string; icon: typeof Users }> = {
  overview: { href: "/admin", label: "Overview", icon: LayoutDashboard },
  bookings: { href: "/admin/bookings", label: "Bookings", icon: CalendarCheck },
  mascon: { href: "/admin/mascon", label: "MASCON Leads", icon: Users },
  isna: { href: "/admin/isna", label: "ISNA 2027", icon: Handshake },
  users: { href: "/admin/users", label: "Users & Access", icon: UserCog },
};

/** Admin navigation: a vertical list in the desktop sidebar, a scrolling row on smaller screens. */
export default function AdminTabs({ links }: { links: AdminLink[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {links.map((key) => {
        const { href, label, icon: Icon } = LINKS[key];
        const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-3 whitespace-nowrap border-b-2 px-3 py-3 font-display text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors lg:border-b-0 lg:border-l-[3px] lg:px-4 ${
              active
                ? "border-rosegold bg-white/5 text-cream"
                : "border-transparent text-sand/80 hover:bg-white/5 hover:text-cream"
            }`}
          >
            <Icon className={`h-4 w-4 ${active ? "text-rosegold" : ""}`} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
