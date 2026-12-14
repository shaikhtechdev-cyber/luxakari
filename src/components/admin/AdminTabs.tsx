"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Bookings" },
  { href: "/admin/mascon", label: "MASCON Leads" },
];

export default function AdminTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Admin sections" className="border-b border-maroon/10 bg-ivory">
      <div className="mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-4 sm:px-6 lg:px-10">
        {TABS.map((t) => {
          const active = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`whitespace-nowrap border-b-[3px] px-4 py-4 font-display text-[11px] font-semibold uppercase tracking-[0.25em] transition-colors ${
                active ? "border-copper text-maroon-ink" : "border-transparent text-taupe hover:text-maroon-ink"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
