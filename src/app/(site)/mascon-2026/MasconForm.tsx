"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { BEDROOMS, TRAVEL_WITH, UMRAH_TIMING, WITH_FAMILY } from "@/lib/mascon";

const LABEL = "mb-2 block font-display text-[10px] font-semibold uppercase tracking-[0.25em] text-gold-dark";

export default function MasconForm({ countries }: { countries: string[] }) {
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const checked = (k: string) => f.get(k) === "on";
    setState("loading");
    setError("");
    try {
      const res = await fetch("/api/mascon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: f.get("name"),
          email: f.get("email"),
          phone: f.get("phone"),
          country: f.get("country"),
          city: f.get("city"),
          travelWith: f.get("travelWith"),
          umrahTiming: f.get("umrahTiming"),
          withFamily: f.get("withFamily"),
          bedrooms: f.get("bedrooms"),
          luckyDraw: checked("luckyDraw"),
          consentAccurate: checked("consentAccurate"),
          consentTerms: checked("consentTerms"),
          consentContact: checked("consentContact"),
          website: f.get("website"),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not save your entry. Please try again.");
      setLink(typeof json.link === "string" ? json.link : "");
      setState("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your entry. Please try again.");
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <div className="mt-12 border-t-[3px] border-t-rosegold bg-ivory px-6 py-14 text-center shadow-[0_30px_60px_-30px_rgba(58,10,18,0.35)] sm:px-12">
        <CheckCircle2 className="mx-auto h-12 w-12 text-copper" strokeWidth={1.5} />
        <h2 className="mt-6 font-heading text-2xl text-maroon-ink sm:text-3xl">Thank You for Participating!</h2>
        <div className="divider-gold mx-auto mt-5 w-16" />
        <p className="mx-auto mt-6 max-w-md text-warmbrown">
          Your entry has been successfully submitted. Best of luck! We look forward to making a special journey possible for
          your family.
        </p>
        {link && (
          <div className="mx-auto mt-8 max-w-md border-t border-maroon/10 pt-8">
            <p className="text-sm text-warmbrown">
              Our team may leave you updates about your entry. Save your private link to see them any time:
            </p>
            <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
              <a href={link} className="btn-dark !px-6 !py-3 !text-[10px]">
                View my entry
              </a>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(link).then(() => setCopied(true));
                }}
                className="btn-outline !px-6 !py-3 !text-[10px]"
              >
                {copied ? "Link copied" : "Copy link"}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="mt-12 space-y-12 border-t-[3px] border-t-rosegold bg-ivory px-5 py-10 shadow-[0_30px_60px_-30px_rgba(58,10,18,0.35)] sm:px-10 sm:py-12"
    >
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      <Section n="1" title="Personal Information">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="1. Full Name *" className="sm:col-span-2">
            <input name="name" required maxLength={120} autoComplete="name" className="input-field" />
          </Field>
          <Field label="2. Email Address *">
            <input name="email" type="email" required maxLength={160} autoComplete="email" className="input-field" />
          </Field>
          <Field label="3. WhatsApp / Contact No. (with country code) *">
            <input
              name="phone"
              type="tel"
              required
              maxLength={40}
              autoComplete="tel"
              placeholder="+966 5x xxx xxxx"
              className="input-field"
            />
          </Field>
          <Field label="4. Country of Residence *">
            <select name="country" required defaultValue="" className="input-field">
              <option value="" disabled>
                Select your country
              </option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="5. City of Residence">
            <input name="city" maxLength={80} autoComplete="address-level2" className="input-field" />
          </Field>
        </div>
      </Section>

      <Section n="2" title="Umrah & Family Travel Details">
        <div className="space-y-8">
          <Choices
            name="travelWith"
            question="6. You are planning to travel for Umrah with? *"
            options={TRAVEL_WITH}
          />
          <Choices name="umrahTiming" question="7. When are you planning to perform Umrah? *" options={UMRAH_TIMING} />
          <Choices name="withFamily" question="8. Are you planning to travel with your family? *" options={WITH_FAMILY} />
          <Choices name="bedrooms" question="9. If interested to purchase property in Madinah or Makkah, which residence size are you interested in? *" options={BEDROOMS} />
        </div>
      </Section>

      <Section n="3" title="Lucky Draw Confirmation">
        <fieldset>
          <legend className="mb-4 text-sm font-semibold text-maroon-ink">
            10. Would you like to participate in the Luxakari One-Week Penthouse Stay Lucky Draw? *
          </legend>
          <Check name="luckyDraw">Yes, count me in!</Check>
        </fieldset>

        <fieldset className="mt-8 border-t border-maroon/10 pt-8">
          <legend className="mb-4 font-display text-[11px] font-semibold uppercase tracking-[0.25em] text-dustyrose">
            Consent &amp; Agreement
          </legend>
          <div className="space-y-3">
            <Check name="consentAccurate">I confirm that the information provided is accurate.</Check>
            <Check name="consentTerms">
              I agree to the lucky draw{" "}
              <a
                href="/legal/mascon-2026-lucky-draw-terms.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-maroon-ink underline decoration-copper underline-offset-4 hover:text-copper"
              >
                terms and conditions
              </a>
              .
            </Check>
            <Check name="consentContact">I agree to be contacted by Luxakari regarding the lucky draw.</Check>
          </div>
        </fieldset>
      </Section>

      {error && (
        <p role="alert" className="border border-dustyrose/40 bg-white px-4 py-3 text-sm text-maroon-ink">
          {error}
        </p>
      )}

      <button type="submit" disabled={state === "loading"} className="btn-dark w-full disabled:cursor-not-allowed disabled:opacity-60">
        {state === "loading" ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Submitting
          </>
        ) : (
          "Submit My Entry"
        )}
      </button>
    </form>
  );
}

function Section({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-6 flex items-baseline gap-4 border-b border-maroon/10 pb-4">
        <span className="font-heading text-2xl text-copper">{n.padStart(2, "0")}</span>
        <h2 className="font-heading text-xl text-maroon-ink sm:text-2xl">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Field({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className={LABEL}>{label}</span>
      {children}
    </label>
  );
}

function Choices({ name, question, options }: { name: string; question: string; options: readonly string[] }) {
  return (
    <fieldset>
      <legend className="mb-4 text-sm font-semibold text-maroon-ink">{question}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o}
            className="flex cursor-pointer items-center gap-3 border border-wine/15 bg-white px-4 py-3 text-sm text-warmbrown transition-colors hover:border-gold has-[:checked]:border-copper has-[:checked]:bg-cream has-[:checked]:text-maroon-ink"
          >
            <input type="radio" name={name} value={o} required className="h-4 w-4 accent-copper" />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Check({ name, children }: { name: string; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm text-warmbrown">
      <input type="checkbox" name={name} required className="mt-0.5 h-4 w-4 shrink-0 accent-copper" />
      <span>{children}</span>
    </label>
  );
}
