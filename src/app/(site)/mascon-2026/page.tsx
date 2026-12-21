import type { Metadata } from "next";
import { countryNames } from "@/lib/mascon";
import MasconForm from "./MasconForm";

export const metadata: Metadata = {
  title: "Win a Family Umrah / Lux Ziyara Experience — MASCON 2026 | Luxakari",
  description:
    "Thank you for visiting the Luxakari booth at MASCON 2026. Register for a chance to win a complimentary Umrah / Lux Ziyara experience for your family.",
};

export default function MasconPage() {
  return (
    <main className="relative bg-cream px-4 pb-24 pt-32 sm:pt-36">
      <div className="mx-auto max-w-3xl">
        <header className="text-center">
          <span className="section-label justify-center">MASCON 2026 · Lucky Draw</span>
          <h1 className="font-heading text-3xl leading-tight text-maroon-ink sm:text-4xl lg:text-[2.75rem]">
            Win a Complimentary Family Umrah / Lux Ziyara Experience!
          </h1>
          <div className="divider-gold mx-auto mt-6 w-20" />
          <p className="mx-auto mt-6 max-w-xl text-warmbrown">
            Thank you for visiting the Luxakari booth at MASCON 2026! Register below for a chance to win a complimentary
            Umrah / Lux Ziyara experience for your family.
          </p>
        </header>

        <MasconForm countries={countryNames()} />
      </div>
    </main>
  );
}
