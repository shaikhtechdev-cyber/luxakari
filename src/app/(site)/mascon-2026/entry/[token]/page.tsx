import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { connectToDatabase } from "@/lib/mongodb";
import { MasconLead } from "@/models/MasconLead";

export const dynamic = "force-dynamic";

// Private page: keep it out of search engines and don't leak the link to other sites.
export const metadata: Metadata = {
  title: "Your MASCON 2026 Entry | Luxakari",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const when = (d: Date) =>
  new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function LeadEntryPage({ params }: { params: { token: string } }) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(params.token)) notFound();
  await connectToDatabase();
  const lead = await MasconLead.findOne({ token: params.token }).lean();
  if (!lead) notFound();

  const updates = lead.comments.filter((c) => c.public).sort((a, b) => +new Date(b.at) - +new Date(a.at));
  const details: [string, string][] = [
    ["Travelling for Umrah with", lead.travelWith || "—"],
    ...(lead.familySize ? ([["Family members", lead.familySize]] as [string, string][]) : []),
    ["Planning Umrah", lead.umrahTiming],
    ["Travelling with family", lead.withFamily],
    ["Interested in", lead.bedrooms || "—"],
    ["Country", [lead.city, lead.country].filter(Boolean).join(", ")],
    ["Entered", when(lead.createdAt)],
  ];

  return (
    <main className="relative bg-cream px-4 pb-24 pt-32 sm:pt-36">
      <div className="mx-auto max-w-3xl">
        <header className="text-center">
          <span className="section-label justify-center">MASCON 2026 · Lucky Draw</span>
          <h1 className="font-heading text-3xl leading-tight text-maroon-ink sm:text-4xl">
            Assalamu Alaikum, {lead.name.split(" ")[0]}
          </h1>
          <div className="divider-gold mx-auto mt-6 w-20" />
          <p className="mx-auto mt-6 max-w-xl text-warmbrown">
            Your entry for the Luxakari one-week penthouse stay lucky draw is confirmed. Updates from our team appear on
            this page.
          </p>
        </header>

        <section className="mt-12 border-t-[3px] border-t-rosegold bg-ivory shadow-[0_30px_60px_-30px_rgba(58,10,18,0.35)]">
          <h2 className="border-b border-maroon/10 px-6 py-5 font-heading text-xl text-maroon-ink sm:px-10">Updates from Luxakari</h2>
          {updates.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-taupe sm:px-10">
              No updates yet. We&apos;ll post here, and email you, when there is news about your entry.
            </p>
          ) : (
            <ol className="divide-y divide-maroon/10">
              {updates.map((c) => (
                <li key={String(c._id)} className="px-6 py-6 sm:px-10">
                  <div className="flex items-center gap-3 text-xs text-taupe">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-maroon text-rosegold">
                      <MessageCircle className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block font-semibold text-maroon-ink">{c.byName} · Luxakari</span>
                      {when(c.at)}
                    </span>
                  </div>
                  <p className="mt-3 whitespace-pre-line text-warmbrown">{c.text}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="mt-6 bg-ivory px-6 py-6 sm:px-10">
          <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.25em] text-dustyrose">Your entry</h2>
          <dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            {details.map(([k, v]) => (
              <div key={k}>
                <dt className="text-taupe">{k}</dt>
                <dd className="text-maroon-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <p className="mt-8 text-center text-sm text-taupe">
          Questions? Email{" "}
          <a href="mailto:connect@luxakari.com" className="text-copper underline-offset-4 hover:underline">
            connect@luxakari.com
          </a>{" "}
          or explore{" "}
          <Link href="/" className="text-copper underline-offset-4 hover:underline">
            luxakari.com
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
