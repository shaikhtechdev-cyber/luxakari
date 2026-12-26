// MASCON 2026 lucky-draw form: answer options shared by the public form, the
// submit API (validation) and the admin leads tab. No server-only imports here.

// Asked on early entries only; kept so their answers still show.
export const FAMILY_SIZES = ["1–2 members", "3–4 members", "5–6 members", "7–10 members", "More than 10 members"] as const;

export const TRAVEL_WITH = ["Family", "Friends", "Umrah Group"] as const;

export const UMRAH_TIMING = [
  "Within the next 3 months",
  "Within 3–6 months",
  "Within 6–12 months",
  "After 1 year",
  "No plans yet",
] as const;

export const WITH_FAMILY = ["Yes", "No", "Not decided yet"] as const;

export const BEDROOMS = ["1 Bedroom", "2 Bedrooms", "3 Bedrooms", "4 Bedrooms / Penthouse", "Not sure yet"] as const;

// ISO 3166-1 alpha-2 codes; names are rendered with Intl.DisplayNames.
const CODES =
  "AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW".split(" ");

// Most visitors are from the region, so these come first in the dropdown.
const FIRST = ["US", "CA", "GB", "PK", "IN", "BD", "MY", "ID", "BN"];

// Plainer names than the ICU defaults ("Hong Kong SAR China", "Congo - Kinshasa"…).
const NAMES: Record<string, string> = {
  HK: "Hong Kong",
  MO: "Macau",
  PS: "Palestine",
  MM: "Myanmar",
  CD: "DR Congo",
  CG: "Congo",
  CI: "Côte d’Ivoire",
  FM: "Micronesia",
  VA: "Vatican City",
};

/** Call on the server and pass to the form, so the HTML and the browser agree. */
export function countryNames(): string[] {
  const dn = new Intl.DisplayNames(["en"], { type: "region" });
  const name = (c: string) => NAMES[c] ?? dn.of(c) ?? c;
  const rest = CODES.filter((c) => !FIRST.includes(c)).map(name).sort((a, b) => a.localeCompare(b));
  return [...FIRST.map(name), ...rest];
}
