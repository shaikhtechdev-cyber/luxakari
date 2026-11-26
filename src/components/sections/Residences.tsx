"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, ArrowUpRight } from "lucide-react";
import Reveal from "@/components/Reveal";
import SectionHeading from "@/components/SectionHeading";
import { media } from "@/lib/media";
import type { BookingPrefill } from "./Booking";

interface Residence {
  id: string;
  name: string;
  location: string;
  image: string;
  /** width / height of the render, so it is shown uncropped */
  ratio: string;
  /** portrait render: show the whole building over a blurred fill instead of cropping */
  contain?: boolean;
  bullets: string[];
  /** book: open for stays · interest: off-plan sales · soon: not bookable yet */
  cta: "book" | "interest" | "soon";
}

// Order matters: Ayn Al Khaif is the lead property.
const RESIDENCES: Residence[] = [
  {
    id: "ayn-al-khaif",
    name: "Ayn Al Khaif",
    location: "Madinah • Saudi Arabia",
    image: media("/images/ayn-al-khaif-front.jpg"),
    ratio: "16 / 9",
    contain: true,
    cta: "book",
    bullets: [
      "56 premium three-bedroom serviced residences in the Ayn Al Khaif area of Madinah, professionally managed for short- to long-term rentals.",
      "Available in 113 sqm, 183.81 sqm and 223.35 sqm duplex penthouse layouts with private rooftop terraces designed for both lifestyle and investment.",
      "Prime location within the Haram Boundary with convenient access to Masjid an-Nabawi, major road networks, schools, universities, healthcare facilities, retail destinations and public transportation — residents benefit from a private shuttle service to all five daily prayers at Masjid an-Nabawi.",
      "Fully furnished residences featuring quality finishes, housekeeping, maintenance and Luxakari's dedicated concierge and guest services for a seamless living experience.",
      "Owner Stay Program allows owners to enjoy personal use of their residence while benefiting from rental income opportunities.",
      "Strong investment opportunity supported by limited residential supply within the Haram Boundary, year-round demand and Madinah's continued growth.",
    ],
  },
  {
    id: "kec-madinah",
    name: "KEC Madinah",
    location: "Madinah • Saudi Arabia",
    image: media("/images/stay-kec-madinah.jpg"),
    ratio: "16 / 9",
    cta: "interest",
    bullets: [
      "Off-plan freehold residences for purchase, with completion from June 2027 onwards.",
      "92 premium serviced residences in the Al Aya project, Knowledge Economic City (KEC), professionally managed for short- to long-term rentals.",
      "Available as 2, 3 and 4-bedroom apartments plus 4-bedroom penthouses ranging from 101 sqm to 353 sqm — many with maid's suites, private balconies and generous terraces.",
      "Fully furnished residences with quality finishes, housekeeping, maintenance and Luxakari's dedicated concierge and guest services — plus an Owner Stay Program allowing personal use alongside rental income.",
      "Prime location within the Haram Boundary: 7 minutes from Masjid an-Nabawi and 2 minutes from the Haramain High-Speed Rail Station, with convenient access to Quba, Mount Uhud, retail destinations and Prince Mohammad bin Abdulaziz International Airport.",
      "Ideally located 200m from the Al Mutqa Almadiniah Mall, a new retail and lifestyle destination in KEC.",
      "Residents enjoy reception, a large lobby, segregated fitness and swimming facilities, a guest majlis and indoor gardens within a masterplanned district of parks, schools, retail and world-class hospitality.",
      "A strong investment opportunity supported by limited supply within the Haram Boundary and Madinah's continued growth.",
    ],
  },
  {
    id: "al-qasr",
    name: "Al Qasr",
    location: "Madinah • Saudi Arabia",
    image: media("/images/al-qasr-front.jpg"),
    ratio: "1447 / 1087",
    cta: "soon",
    bullets: [
      "60 premium two-bedroom serviced residences in the Al Qasr area of Madinah, professionally managed by Luxakari for short- to mid-term rentals.",
      "Fully furnished in 76.56 sqm and 84.03 sqm layouts designed for comfortable living and long-term investment.",
      "Prime location within the Haram Boundary with easy access to Masjid an-Nabawi, major road networks, educational institutions, healthcare facilities, retail destinations and public transportation — plus a private shuttle service to all five daily prayers at Masjid an-Nabawi.",
      "Fully managed serviced residences with quality finishes, housekeeping, maintenance, concierge services and Luxakari's hospitality-driven management platform.",
      "Owner Stay Program offers owners personal usage while generating income through professional rental management.",
      "Attractive investment opportunity supported by limited residential supply within the Haram Boundary, strong year-round demand and Luxakari's serviced residence model.",
    ],
  },
];

export default function Residences() {
  const [active, setActive] = useState(0);

  // Pre-select this residence in the booking form (the link itself scrolls there).
  function enquire(r: Residence) {
    const detail: BookingPrefill = {
      property: `${r.name} — Lux Residences`,
      message:
        r.cta === "interest"
          ? `I'd like to register my interest in purchasing at ${r.name} (freehold, off-plan).`
          : undefined,
    };
    window.dispatchEvent(new CustomEvent("luxakari:prefill-booking", { detail }));
  }

  // The Portfolio menu links to #lux-residences-<id>: open that residence's tab
  // when the page loads with that hash or the hash changes.
  useEffect(() => {
    const syncFromHash = () => {
      const i = RESIDENCES.findIndex((r) => window.location.hash === `#lux-residences-${r.id}`);
      if (i >= 0) setActive(i);
    };
    // Re-clicking a link whose hash is already in the URL fires no hashchange.
    const onClick = (e: MouseEvent) => {
      const href = (e.target as Element | null)?.closest?.("a")?.getAttribute("href") ?? "";
      const i = RESIDENCES.findIndex((r) => href.endsWith(`#lux-residences-${r.id}`));
      if (i >= 0) setActive(i);
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", syncFromHash);
      document.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <section id="lux-residences" className="relative py-24 lg:py-32">
      <div className="mx-auto max-w-[1400px] px-5 lg:px-10">
        <SectionHeading
          label="Portfolio"
          title="Lux Residences"
          titleClassName="text-gold-gradient"
        />

        {/* Tabs */}
        <div className="mb-12 flex flex-wrap gap-3">
          {RESIDENCES.map((r, i) => (
            <button
              key={r.id}
              id={`lux-residences-${r.id}`}
              onClick={() => setActive(i)}
              className={`relative rounded-full px-7 py-3 font-display text-[11px] font-semibold uppercase tracking-[0.22em] transition-colors duration-300 ${
                active === i ? "text-wine-deepest" : "text-wine/75 hover:text-gold"
              }`}
            >
              {active === i && (
                <motion.span
                  layoutId="activePill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-gold-gradient"
                />
              )}
              <span className="relative z-10">{r.name}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={RESIDENCES[active].id}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-12"
          >
            {/* Frame uses each render's ratio, capped so the whole image
                fits on screen below the header and tabs. A portrait
                render is shown whole over a blurred copy of itself. */}
            <div
              className="group relative mx-auto sm:max-w-[var(--fit-w)]"
              style={{ "--fit-w": `calc((100svh - 13rem) * ${RESIDENCES[active].ratio})` } as React.CSSProperties}
            >
              <div
                className="relative overflow-hidden rounded-2xl border border-copper/25 shadow-[0_30px_60px_-30px_rgba(58,10,18,0.45)] [aspect-ratio:var(--ratio)] sm:rounded-[1.75rem]"
                style={{ "--ratio": RESIDENCES[active].ratio } as React.CSSProperties}
              >
                {RESIDENCES[active].contain && (
                  <img
                    src={RESIDENCES[active].image}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl brightness-75"
                  />
                )}
                <motion.img
                  key={RESIDENCES[active].image}
                  src={RESIDENCES[active].image}
                  alt={`Lux Residences ${RESIDENCES[active].name}`}
                  initial={{ scale: 1.04, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  className={`relative h-full w-full ${RESIDENCES[active].contain ? "object-contain" : "object-cover"}`}
                />
              </div>
              {RESIDENCES[active].cta !== "soon" && (
                <motion.a
                  href="#hubspot-form"
                  onClick={() => enquire(RESIDENCES[active])}
                  whileHover={{ scale: 1.06, rotate: 8 }}
                  className="absolute -bottom-5 right-5 flex h-11 w-11 items-center justify-center rounded-full sm:-bottom-6 sm:right-8 sm:h-14 sm:w-14 bg-gold-gradient text-wine-deepest shadow-[0_16px_40px_-10px_rgba(201,138,107,0.8)]"
                  aria-label="Enquire about this residence"
                >
                  <ArrowUpRight className="h-6 w-6" />
                </motion.a>
              )}
            </div>

            <div>
              <p className="flex items-center gap-2 font-display text-[11px] uppercase tracking-[0.3em] text-gold-dark">
                <MapPin className="h-3.5 w-3.5" />
                {RESIDENCES[active].location}
              </p>
              <h3 className="mt-3 font-heading text-3xl font-medium text-wine lg:text-4xl">
                Lux Residences {RESIDENCES[active].name}
              </h3>
              <ul className="mt-7 grid gap-x-12 gap-y-4 lg:grid-cols-2">
                {RESIDENCES[active].bullets.map((b, i) => (
                  <Reveal
                    as="li"
                    index={i}
                    key={b}
                    className="flex items-start gap-4 font-body text-base leading-relaxed text-wine/85"
                  >
                    <span className="mt-2 h-2 w-2 shrink-0 rotate-45 bg-gold shadow-[0_0_10px_#C98A6B]" />
                    {b}
                  </Reveal>
                ))}
              </ul>
              <Reveal index={6} className="mt-9">
                {RESIDENCES[active].cta === "soon" ? (
                  <span
                    aria-disabled="true"
                    className="btn-outline inline-flex cursor-not-allowed opacity-70 hover:!translate-y-0 hover:!bg-transparent"
                  >
                    Coming Soon
                  </span>
                ) : (
                  <a href="#hubspot-form" onClick={() => enquire(RESIDENCES[active])} className="btn-cream btn-shine">
                    {RESIDENCES[active].cta === "interest" ? "Register Your Interest" : "Book Now"}
                  </a>
                )}
              </Reveal>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
