import type { Match, Scholarship, StudentProfile } from "./types";

// Deterministic eligibility check. Claude never decides eligibility on its
// own: it extracts tags from a real page, and this code compares them to the
// student. Same inputs, same answer, every time.

const STATES: Record<string, string> = {
  al: "alabama", ak: "alaska", az: "arizona", ar: "arkansas", ca: "california", co: "colorado", ct: "connecticut",
  de: "delaware", fl: "florida", ga: "georgia", hi: "hawaii", id: "idaho", il: "illinois", in: "indiana", ia: "iowa",
  ks: "kansas", ky: "kentucky", la: "louisiana", me: "maine", md: "maryland", ma: "massachusetts", mi: "michigan",
  mn: "minnesota", ms: "mississippi", mo: "missouri", mt: "montana", ne: "nebraska", nv: "nevada", nh: "new hampshire",
  nj: "new jersey", nm: "new mexico", ny: "new york", nc: "north carolina", nd: "north dakota", oh: "ohio",
  ok: "oklahoma", or: "oregon", pa: "pennsylvania", ri: "rhode island", sc: "south carolina", sd: "south dakota",
  tn: "tennessee", tx: "texas", ut: "utah", vt: "vermont", va: "virginia", wa: "washington", wv: "west virginia",
  wi: "wisconsin", wy: "wyoming", dc: "district of columbia",
};

export const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, " ");

export function normState(s: string): string {
  const n = norm(s).replace(/\./g, "");
  return STATES[n] ?? n;
}

// Student -> set of "dim:value" facts. Unknown dimensions are simply absent.
export function studentFacts(p: StudentProfile): Map<string, Set<string>> {
  const f = new Map<string, Set<string>>();
  const add = (dim: string, v: string) => {
    if (!v) return;
    if (!f.has(dim)) f.set(dim, new Set());
    f.get(dim)!.add(v);
  };

  const level = p.educationLevel;
  if (level === "high_school_senior" || level === "high_school_junior") add("level", "hs");
  if (level === "undergrad" || level === "community_college") add("level", "undergrad");
  if (level === "grad") add("level", "grad");

  if (p.state) add("state", normState(p.state));
  if (p.city) add("city", norm(p.city));
  if (p.county) add("county", norm(p.county).replace(/ county$/, ""));
  if (p.country) add("country", norm(p.country));

  const cit = norm(p.citizenship);
  if (/citizen|permanent|green card|national|refugee|asylee/.test(cit) && !/india/.test(cit)) add("citizenship", "us_eligible");
  if (/daca|undocumented|tps|dreamer/.test(cit)) add("citizenship", "undocumented");
  if (/india/.test(cit)) add("citizenship", "indian");

  const eth = norm(`${p.ethnicity} ${p.ancestryCountry}`);
  if (/hispanic|latin|mexic|puerto|dominican|cuban|salvador|guatemal|colombia|venezuel|peru|ecuador/.test(eth)) add("heritage", "hispanic");
  if (/black|african|haitian|jamaican|nigerian|ethiopian|ghana|somali|kenya/.test(eth)) add("heritage", "black");
  if (/asian|indian|india|chinese|filipin|korean|vietnam|japanese|pakistan|bangladesh|nepal|sri lank|pacific|hawaiian|samoan|tongan|hmong|thai|cambodian|laotian|telugu|tamil|gujarati|punjabi/.test(eth)) add("heritage", "asian_pi");
  if (/pacific|hawaiian|samoan|tongan|chamorro|fijian|marshallese/.test(eth)) add("heritage", "pacific_islander");
  if (/native|american indian|alaska|indigenous|tribal|first nation/.test(eth) || p.tribeOrNation.trim()) add("heritage", "native");

  if (/\b(sc|st|scheduled caste|scheduled tribe|dalit|adivasi)\b/i.test(p.casteOrCommunity)) add("caste", "sc_st");
  if (/\bobc\b|other backward/i.test(p.casteOrCommunity)) add("caste", "obc");

  if (p.householdIncomeBand === "under_30k" || p.householdIncomeBand === "30k_60k") add("need", "high");
  else if (p.householdIncomeBand === "60k_100k") add("need", "moderate");
  if (p.firstGen) add("first_gen", "yes");
  if (p.lgbtq) add("lgbtq", "yes");
  if (p.disability.trim()) add("disability", "yes");
  if (p.militaryFamily.trim()) add("military", "yes");
  if (p.parentUnions.trim()) add("union", "yes");
  if (/female|woman|girl|\bf\b/i.test(p.gender)) add("gender", "woman");

  const major = norm(p.intendedMajor);
  if (/engineer|computer|software|math|physic|chemi|biolog|science|data|statistic|robot|nurs|pre-?med|medic/.test(major)) add("major", "stem");
  if (/educat|teach/.test(major)) add("major", "education");
  if (/business|financ|account|econom|marketing/.test(major)) add("major", "business");
  if (/art|music|design|film|theat|writ|journal/.test(major)) add("major", "arts");
  const gpa = parseFloat(p.gpa.match(/\d\.\d+/)?.[0] ?? "");
  if (gpa >= 3.5) add("merit", "yes");

  return f;
}

const LABELS: Record<string, (v: string) => string> = {
  level: (v) => (v === "hs" ? "You're in high school" : v === "grad" ? "You're a grad student" : "You're in college"),
  state: (v) => `You live in ${title(v)}`,
  city: (v) => `You live in ${title(v)}`,
  county: (v) => `You live in ${title(v)} County`,
  citizenship: (v) => (v === "undocumented" ? "Open to DACA/undocumented students" : v === "indian" ? "Indian citizenship" : "Your citizenship status qualifies"),
  heritage: (v) => ({ hispanic: "Your Hispanic/Latino heritage", black: "Your Black/African heritage", asian_pi: "Your Asian/Pacific Islander heritage", native: "Your Native/tribal heritage", pacific_islander: "Your Pacific Islander heritage" } as Record<string, string>)[v] ?? `Your heritage (${v})`,
  caste: () => "Your community/caste category",
  need: () => "Your family's financial situation",
  first_gen: () => "You're first-generation",
  lgbtq: () => "LGBTQ+ students",
  disability: () => "Disability support",
  military: () => "Your family's military service",
  union: () => "Your parent's union membership",
  gender: () => "Women in this field",
  major: (v) => `Your intended major (${v === "stem" ? "STEM" : v})`,
  merit: () => "Your academic record",
};

function title(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

// Dimensions where a hard requirement can't be checked because the student
// left the field blank. We keep the match but say what to confirm.
const SOFT_IF_UNKNOWN = new Set(["citizenship", "need", "merit"]);

export function scoreScholarship(s: Scholarship, facts: Map<string, Set<string>>): { score: number; reasons: string[] } | null {
  let score = 40;
  const reasons: string[] = [];
  const caveats: string[] = [];

  for (const raw of s.tags) {
    const soft = raw.startsWith("+");
    const [dim, vals] = (soft ? raw.slice(1) : raw).split(":");
    if (!dim) continue;
    const have = facts.get(dim);
    // "+need" with no value means "any signal on this dimension".
    const wanted = vals ? vals.split("|").map((v) => (dim === "state" ? normState(v) : norm(v))) : null;
    const hit = !have ? undefined : wanted ? wanted.find((w) => have.has(w)) : [...have][0];

    if (hit) {
      // Narrow pools (local, heritage, family ties) beat broad national ones.
      const weight = soft ? 8 : { city: 22, county: 22, caste: 22, union: 20, military: 18, heritage: 18, state: 14, lgbtq: 16, disability: 16, citizenship: 6, level: 4 }[dim] ?? 10;
      score += weight;
      const label = LABELS[dim]?.(hit);
      if (label && dim !== "level") reasons.push(label);
    } else if (!soft) {
      if (!have && SOFT_IF_UNKNOWN.has(dim)) {
        caveats.push(`Confirm ${dim === "citizenship" ? "citizenship/residency rules" : dim}`);
        score -= 6;
      } else {
        return null; // fails a hard requirement
      }
    }
  }

  if (reasons.length === 0) reasons.push("Broad eligibility: open to students like you");
  return { score: Math.max(5, Math.min(99, score)), reasons: [...reasons, ...caveats] };
}

export function matchAll(list: Scholarship[], p: StudentProfile, foundVia = "Curated catalog"): Match[] {
  const facts = studentFacts(p);
  const out: Match[] = [];
  for (const s of list) {
    const r = scoreScholarship(s, facts);
    if (r) out.push({ ...s, ...r, foundVia });
  }
  return out.sort((a, b) => b.score - a.score);
}
