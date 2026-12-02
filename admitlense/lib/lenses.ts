import type { Lens, StudentProfile } from "./types";

// The dot-connector, rule layer. Every attribute of a student is a door to a
// separate pool of money: their block, county, state, ancestral district,
// language, community, parent's employer and union, faith, major, sport.
// These rules guarantee breadth even with no AI at all; lib/ai.ts adds the
// creative, street-smart lenses on top.
//
// Privacy: queries never include the student's name, email, or street address.
// Heritage, caste, religion and family details are only used when the student
// opted in with consentSearchUse.

const list = (s: string) =>
  s
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

export function cycleYear(now = new Date()): number {
  // Seniors applying in fall/winter are funding the NEXT academic year.
  return now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
}

export function ruleLenses(p: StudentProfile): Lens[] {
  const Y = cycleYear();
  const L: Lens[] = [];
  const push = (label: string, query: string, rationale: string) =>
    L.push({ id: `r${L.length}`, label, query, rationale, source: "rules" });
  const lvl = p.educationLevel.startsWith("high_school") ? "high school seniors" : p.educationLevel === "grad" ? "graduate students" : "college students";
  const sensitive = p.consentSensitive && p.consentSearchUse;

  // Geography ladder: local money has the fewest applicants.
  if (p.city && p.state) {
    push(`${p.city} local awards`, `${p.city} ${p.state} scholarship ${lvl} ${Y}`, "City-level awards often get only a handful of applicants.");
    push(`${p.city} service clubs`, `${p.city} ${p.state} Rotary OR Lions OR Kiwanis club scholarship ${Y}`, "Service clubs fund local students every spring and rarely advertise widely.");
  }
  if (p.county && p.state) {
    push(`${p.county} County foundation`, `${p.county} County ${p.state} community foundation scholarships`, "Community foundations manage dozens of small named funds in one application.");
  }
  if (p.state) {
    push(`${p.state} state aid`, `${p.state} state grant program for ${lvl} ${Y}`, "State grants are large and often first-come, first-served.");
    push(`${p.state} credit unions & utilities`, `${p.state} credit union scholarship ${Y} students`, "Credit unions and utilities run member scholarships with small pools.");
  }

  // Academics and targets.
  if (p.intendedMajor) {
    push(`${p.intendedMajor} awards`, `${p.intendedMajor} scholarship ${lvl} ${Y}`, "Field-specific awards narrow the pool.");
    if (p.state) push(`${p.intendedMajor} associations`, `${p.state} ${p.intendedMajor} professional association student scholarship`, "Professional associations fund future members in their state.");
  }
  for (const c of list(p.targetColleges).slice(0, 4)) {
    push(`${c} institutional aid`, `${c} scholarships for incoming students ${Y}`, "Institutional aid is the biggest money most students leave unclaimed.");
  }
  for (const a of list(p.activities).slice(0, 4)) {
    push(`${a}`, `${a} scholarship ${Y}`, "Activities and sports have dedicated funds.");
  }

  // Family ties.
  if (p.firstGen) push("First-generation", `first generation college student scholarship ${p.state} ${Y}`, "Many funds prioritize first-generation students.");
  for (const e of list(p.parentEmployers).slice(0, 4)) {
    push(`${e} family benefit`, `${e} scholarship for employees' children`, "Big employers run dependent scholarships that only employees' kids can enter.");
  }
  for (const u of list(p.parentUnions).slice(0, 3)) {
    push(`${u} union`, `${u} union scholarship members dependents ${Y}`, "Unions and their locals fund members' children.");
  }

  if (sensitive) {
    if (p.householdIncomeBand && ["under_30k", "30k_60k"].includes(p.householdIncomeBand)) {
      push("Need-based", `need-based scholarship low income ${lvl} ${p.state} ${Y}`, "Need-based awards weigh circumstances over grades.");
    }
    if (p.militaryFamily) push("Military family", `scholarship for children of ${p.militaryFamily} ${Y}`, "Military family funds are generous and specific.");
    if (p.ethnicity) push(`${p.ethnicity} heritage`, `${p.ethnicity} student scholarship ${Y}`, "Heritage organizations fund their own community.");
    for (const lang of list(p.languages).slice(0, 2)) {
      if (/english/i.test(lang)) continue;
      push(`${lang} speakers' associations`, `${lang} association of North America scholarship students`, "Language and cultural associations run member-community scholarships.");
    }
    if (p.ancestryCountry) {
      push(`${p.ancestryCountry} diaspora`, `${p.ancestryCountry} American association scholarship ${p.state || ""}`.trim(), "Diaspora associations in your state fund local students.");
    }
    if (p.ancestryRegion) {
      push(`${p.ancestryRegion} roots`, `${p.ancestryRegion} NRI OR diaspora association scholarship students abroad`, "Regional associations from back home support their diaspora.");
    }
    if (p.casteOrCommunity) {
      push(`${p.casteOrCommunity} community`, `${p.casteOrCommunity} community association scholarship students`, "Community and caste associations, at home and abroad, fund their students.");
    }
    if (p.tribeOrNation) push(`${p.tribeOrNation}`, `${p.tribeOrNation} tribal higher education scholarship`, "Tribes run their own higher-education programs for enrolled members and descendants.");
    if (p.religion) push(`${p.religion} community`, `${p.religion} scholarship ${p.state} students ${Y}`, "Congregations and faith foundations fund local students.");
    if (p.lgbtq) push("LGBTQ+", `LGBTQ scholarship ${lvl} ${Y}`, "Dedicated LGBTQ+ funds.");
    if (p.disability) push("Disability", `${p.disability} student scholarship ${Y}`, "Condition-specific foundations fund students directly.");
    if (/female|woman|girl/i.test(p.gender) && p.intendedMajor) push(`Women in ${p.intendedMajor}`, `women in ${p.intendedMajor} scholarship ${Y}`, "Funds for women in fields where they're underrepresented.");
  }

  if (/daca|undocumented|tps/i.test(p.citizenship)) push("Undocumented-friendly", `scholarships for undocumented DACA students ${p.state} ${Y}`, "Funds that don't require citizenship or FAFSA.");

  return L;
}
