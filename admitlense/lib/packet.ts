import crypto from "node:crypto";
import { essayOutline, hasClaude } from "./ai";
import type { ApplyPacket, Match, StudentProfile } from "./types";

// Assisted Apply. AdmitLense prepares everything an application needs:
// pre-filled answers, a document checklist, and an essay OUTLINE built from the
// student's own stories. The student reviews, writes the essay in their own
// words, and clicks submit themselves. We do not submit on a student's behalf:
// most scholarships require the applicant to certify their own work, and many
// forms prohibit third-party submission.

export const PRICE_PER_PACKET_USD = 2;

const LEVEL: Record<string, string> = {
  high_school_senior: "High school senior",
  high_school_junior: "High school junior",
  undergrad: "Undergraduate",
  community_college: "Community college student",
  grad: "Graduate student",
  other: "Other",
};

export async function buildPacket(p: StudentProfile, s: Match): Promise<ApplyPacket> {
  const prefill = [
    { field: "First name", value: p.firstName },
    { field: "Email", value: p.email },
    { field: "Current level", value: LEVEL[p.educationLevel] ?? p.educationLevel },
    { field: "Expected graduation", value: p.gradYear },
    { field: "GPA", value: p.gpa },
    { field: "Intended major", value: p.intendedMajor },
    { field: "Colleges applying to", value: p.targetColleges },
    { field: "City / County / State", value: [p.city, p.county && `${p.county} County`, p.state].filter(Boolean).join(", ") },
    { field: "Citizenship / residency", value: p.citizenship },
    { field: "First-generation", value: p.firstGen ? "Yes" : "" },
    { field: "Activities", value: p.activities },
  ].filter((x) => x.value);

  const checklist = [
    `Open the official page and confirm this year's deadline and rules: ${s.url}`,
    ...s.requirements.map((r) => `Prepare: ${r}`),
    "Ask recommenders at least 3 weeks before the deadline",
    "Write the essay in your own words using the outline below",
    "Review every pre-filled answer, then submit it yourself",
  ];

  let outline: string;
  try {
    outline = hasClaude() ? await essayOutline(p, s) : fallbackOutline(p, s);
  } catch {
    outline = fallbackOutline(p, s);
  }

  return {
    id: crypto.randomBytes(8).toString("hex"),
    scholarshipId: s.id,
    createdAt: new Date().toISOString(),
    status: "draft_ready",
    prefill,
    essayOutline: outline,
    checklist,
    priceUsd: PRICE_PER_PACKET_USD,
  };
}

function fallbackOutline(p: StudentProfile, s: Match): string {
  return [
    `**Essay outline for ${s.name}**`,
    ``,
    `1. **Hook:** open with one specific moment from your life${p.stories ? ` (you mentioned: "${p.stories.slice(0, 120)}...")` : ""}.`,
    `2. **Connect to the award:** this fund cares about: ${s.reasons.slice(0, 2).join("; ")}. Show, don't tell.`,
    `3. **What you did:** one or two concrete actions from ${p.activities || "your activities"}.`,
    `4. **Where you're going:** how ${p.intendedMajor || "your studies"} connects to your community.`,
    `5. **Close:** tie back to the opening moment.`,
    ``,
    `_Add ANTHROPIC_API_KEY for a personalized outline. Either way, the words must be yours._`,
  ].join("\n");
}
