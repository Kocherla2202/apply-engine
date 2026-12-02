import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { SENSITIVE_FIELDS, type Lens, type Scholarship, type StudentProfile } from "./types";

// Claude's two jobs:
//  1. PLAN: think sideways about where money for this student hides, and turn
//     each idea into a web search. Creativity is welcome here, because a bad
//     idea only costs one search.
//  2. READ: pull scholarships out of a real fetched page. Zero creativity here.
//     Every result must carry a verbatim quote from the page, and lib/engine.ts
//     throws out anything whose quote isn't actually on the page.

const MODEL = "claude-opus-5-5";
export const hasClaude = () => Boolean(process.env.ANTHROPIC_API_KEY);

let _client: Anthropic | null = null;
const client = () => (_client ??= new Anthropic());

// What Claude may see: no name, no email. Sensitive fields only with consent.
export function redactedProfile(p: StudentProfile): Record<string, unknown> {
  const out: Record<string, unknown> = { ...p };
  delete out.firstName;
  delete out.email;
  delete out.consentSensitive;
  delete out.consentSearchUse;
  if (!p.consentSearchUse) for (const k of SENSITIVE_FIELDS) delete out[k];
  for (const [k, v] of Object.entries(out)) if (v === "" || v === false) delete out[k];
  return out;
}

const PlanSchema = z.object({
  lenses: z.array(
    z.object({
      label: z.string().describe("Short name of the connection, 2-6 words"),
      query: z.string().describe("A web search query, 4-14 words"),
      rationale: z.string().describe("One sentence: the dot you connected and why money is likely there"),
    }),
  ),
});

const PLAN_SYSTEM = `You are a street-smart scholarship hunter who has helped thousands of first-generation and immigrant students pay for college. You know the real money is rarely on the big national lists. It sits with county community foundations, the Rotary club two towns over, a parent's employer, the parent's union local, the credit union, the hospital system, the church or temple, the diaspora association from the family's home district, language associations, caste and community associations abroad, tribal education offices, alumni clubs, local businesses honoring a founder, and quirky named funds.

Given a student profile (no name), connect dots the student would never think of. Examples of the kind of thinking wanted:
- Parent works at a hospital: hospital auxiliary and health-system foundation scholarships.
- Family from Guntur, Andhra Pradesh, speaks Telugu: Telugu associations in North America and the specific regional association from that district.
- Lives in Cook County, Illinois, wants nursing: Illinois nursing workforce grants, Chicago-area hospital pipeline programs.
- Plays the cello in a youth orchestra: string-player and local symphony guild awards.

Return 15 to 20 search lenses that do NOT duplicate the obvious ones already planned (listed by the user). Each query must be something a search engine can answer. Never include the student's name, email, or street address in a query. Do not claim any specific scholarship exists; you are proposing places to look.`;

// Hosts cap a request's lifetime (Netlify: about 30s), so the planner gets a
// hard deadline and no retries. If it runs out, the scan uses rule lenses.
const PLAN_TIMEOUT_MS = Number(process.env.ADMITLENSE_PLAN_TIMEOUT_SECONDS ?? 15) * 1000;

export async function aiLenses(p: StudentProfile, existing: Lens[]): Promise<Lens[]> {
  const res = await client().messages.parse({
    model: MODEL,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: zodOutputFormat(PlanSchema) },
    system: PLAN_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Student profile:\n${JSON.stringify(redactedProfile(p), null, 2)}\n\nAlready planned searches (don't repeat):\n${existing.map((l) => `- ${l.query}`).join("\n")}\n\nToday's date: ${new Date().toISOString().slice(0, 10)}`,
      },
    ],
  }, { timeout: PLAN_TIMEOUT_MS, maxRetries: 0 });
  if (res.stop_reason === "refusal" || !res.parsed_output) return [];
  return res.parsed_output.lenses.map((l, i) => ({ ...l, id: `a${i}`, source: "ai" as const }));
}

const ExtractSchema = z.object({
  scholarships: z.array(
    z.object({
      name: z.string(),
      provider: z.string(),
      amount: z.string().describe('As stated on the page, or "varies"'),
      deadline: z.string().describe('As stated on the page, or "check site"'),
      eligibilitySummary: z.string().describe("One or two plain sentences"),
      evidenceQuote: z
        .string()
        .describe("A sentence copied EXACTLY, character for character, from the page that states the eligibility rules"),
      requirements: z.array(z.string()),
      tags: z.array(z.string()).describe("Eligibility tags in the grammar given in the system prompt"),
      applyUrl: z.string().describe("The best URL on the page for this specific award, or empty string"),
      appearsOpenOrRecurring: z.boolean().describe("False if the page says it is discontinued or the only cycle shown has clearly closed with no sign of recurring"),
    }),
  ),
});

const EXTRACT_SYSTEM = `You extract scholarships and grants from ONE web page. You only report what the page itself says. If the page is a listicle, a blog, or an aggregator, extract only awards whose eligibility rules are actually written on this page. If the page contains no scholarship, return an empty list. Never fill gaps from memory.

evidenceQuote must be copied verbatim from the page text. If you cannot quote the eligibility rule, leave that award out.

Tag grammar (hard requirements unless prefixed with +):
- level:hs | level:undergrad | level:grad   (combine with |, e.g. level:hs|undergrad)
- state:<full state name lowercase>, city:<city lowercase>, county:<county name lowercase, no "county">
- citizenship:us_eligible (citizens/permanent residents only), citizenship:undocumented (DACA/undocumented welcome or required), citizenship:indian
- heritage:hispanic|black|asian_pi|native
- caste:sc_st, caste:obc
- gender:woman, lgbtq:yes, disability:yes, military:yes, union:yes, first_gen:yes
- major:stem|education|business|arts
- +need (need-based, soft), +merit (merit-based, soft), +first_gen (preference, soft)
Only add a hard tag when the page makes it a requirement. Employer-only or membership-only awards: add a hard tag like employer:<company lowercase> or member:<org lowercase>.`;

export type Extracted = z.infer<typeof ExtractSchema>["scholarships"][number];

export async function extractScholarships(page: { url: string; title: string; markdown: string }): Promise<Extracted[]> {
  // Pages beyond ~60k characters are navigation-heavy; the eligibility text is
  // almost always near the top. Keep the cost per page predictable.
  const text = page.markdown.slice(0, 60_000);
  const res = await client().messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low", format: zodOutputFormat(ExtractSchema) },
    system: EXTRACT_SYSTEM,
    messages: [{ role: "user", content: `URL: ${page.url}\nTitle: ${page.title}\n\n<page>\n${text}\n</page>` }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) return [];
  return res.parsed_output.scholarships;
}

export async function essayOutline(p: StudentProfile, s: Scholarship): Promise<string> {
  const res = await client().messages.create({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "medium" },
    system:
      "You coach students on scholarship essays. You write OUTLINES, never finished essays: the student must write their own words, and most scholarships require that the essay be the applicant's own work. Use only facts from the student's profile. Point out which of their real stories fits this award best and why. Plain markdown, under 250 words, no em dashes.",
    messages: [
      {
        role: "user",
        content: `Scholarship: ${s.name} (${s.provider})\nEligibility: ${s.eligibilitySummary}\nRequirements: ${s.requirements.join(", ")}\n\nStudent profile:\n${JSON.stringify(redactedProfile(p), null, 2)}`,
      },
    ],
  });
  return res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
}
