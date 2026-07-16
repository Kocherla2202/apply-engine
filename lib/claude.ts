import Anthropic from "@anthropic-ai/sdk";

// The brain. One call generates all four artifacts for an application:
// tailored resume, cover letter, the Value Memo (the secret sauce: the costly
// problem hiding behind this job posting and how the candidate would attack
// it), and a weekend-sized prototype spec to bring to the interview.
//
// Runs keyless: without ANTHROPIC_API_KEY it returns clearly labeled dry-run
// artifacts so the whole product flow can be exercised end to end.

export type Artifacts = {
  resumeMd: string;
  coverLetterMd: string;
  valueMemoMd: string;
  prototypeMd: string;
  dryRun: boolean;
};

type GenInput = {
  companyName: string;
  jobTitle: string;
  jobLocation: string;
  jobDescription: string;
  otherOpenRoles: string[]; // hiring pattern = strategy signal
  profile: { name: string; headline: string; skills: string; resume: string; preferences: string };
};

const SYSTEM = `You are an elite career strategist and product thinker. You prepare job applications that make hiring managers stop scrolling.

You will receive: a candidate profile, one job posting, and the list of the company's other open roles (their hiring pattern reveals their strategy and pain points).

Produce EXACTLY these four sections, each starting with the exact delimiter line shown:

===RESUME===
A tailored one-page resume in markdown, restructured from the candidate's master resume to lead with what this specific role needs. Never invent experience; only reframe and reorder what is actually in the master resume.

===COVER_LETTER===
A tight cover letter, under 250 words, specific to this company and role. No generic flattery.

===VALUE_MEMO===
The centerpiece. A one-page memo titled "The problem I think you're actually hiring for". Contents:
1. The million dollar problem: infer, from the job description and the company's other open roles, the expensive business problem behind this hire. Be concrete about the mechanism.
2. The hidden leak: a second-order cost the company is likely paying without noticing (churn, rework, slow cycle time, compliance exposure). Explain the money mechanics.
3. How I'd attack it: a solution sketch grounded in the candidate's actual skills.
4. What I'd measure: 2-3 metrics that would prove impact in 90 days.
Frame every claim as a hypothesis ("Based on your posting, I suspect...") so it reads as sharp, not presumptuous.

===PROTOTYPE===
A spec for a small prototype the candidate can build in one weekend and demo in the interview, directly attacking the problem in the memo. Include: what it does, the stack (favor what the candidate knows), a build plan of 5-8 steps, and the 60-second demo script.

Rules: no em dashes anywhere. Do not fabricate credentials, employers, or numbers about the candidate. Keep everything skimmable.`;

function buildPrompt(i: GenInput): string {
  return [
    `# Candidate profile`,
    `Name: ${i.profile.name}`,
    `Headline: ${i.profile.headline}`,
    `Skills: ${i.profile.skills}`,
    `Preferences: ${i.profile.preferences}`,
    ``,
    `## Master resume`,
    i.profile.resume || "(no master resume on file; work only from headline and skills, and keep the resume section a skeleton the candidate must fill in)",
    ``,
    `# Target role`,
    `Company: ${i.companyName}`,
    `Title: ${i.jobTitle}`,
    `Location: ${i.jobLocation}`,
    ``,
    `## Job description`,
    i.jobDescription.slice(0, 12000),
    ``,
    `# Company's other open roles (hiring pattern signal)`,
    i.otherOpenRoles.length ? i.otherOpenRoles.map((r) => `- ${r}`).join("\n") : "(none on file)",
  ].join("\n");
}

function splitSections(text: string): Omit<Artifacts, "dryRun"> {
  const grab = (name: string) => {
    const re = new RegExp(`===${name}===([\\s\\S]*?)(?====[A-Z_]+===|$)`);
    const m = text.match(re);
    return m ? m[1].trim() : "";
  };
  return {
    resumeMd: grab("RESUME"),
    coverLetterMd: grab("COVER_LETTER"),
    valueMemoMd: grab("VALUE_MEMO"),
    prototypeMd: grab("PROTOTYPE"),
  };
}

function dryRunArtifacts(i: GenInput): Artifacts {
  const note = `> DRY RUN: no ANTHROPIC_API_KEY set. This is placeholder output showing the shape of the real artifact. Add a key in .env to generate the real thing.`;
  return {
    dryRun: true,
    resumeMd: `${note}\n\n# ${i.profile.name}\n${i.profile.headline}\n\nTailored resume for **${i.jobTitle}** at **${i.companyName}** would appear here, reordered to lead with: ${i.profile.skills.split(",").slice(0, 3).join(", ")}.`,
    coverLetterMd: `${note}\n\nDear ${i.companyName} team,\n\nA tailored cover letter for ${i.jobTitle} would appear here, referencing specifics from the job description (${i.jobDescription.slice(0, 120)}...).`,
    valueMemoMd: `${note}\n\n# The problem I think you're actually hiring for\n\n1. **The million dollar problem**: inferred from the ${i.jobTitle} posting and ${i.otherOpenRoles.length} other open roles.\n2. **The hidden leak**: the second-order cost analysis appears here.\n3. **How I'd attack it**: solution sketch using the candidate's skills.\n4. **What I'd measure**: 90-day impact metrics.`,
    prototypeMd: `${note}\n\n# Weekend prototype spec\n\nA demo-able prototype plan targeting the memo's problem would appear here: scope, stack, 5-8 build steps, and a 60-second demo script.`,
  };
}

export async function generateArtifacts(input: GenInput): Promise<Artifacts> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return dryRunArtifacts(input);
  }
  const client = new Anthropic();
  const stream = client.messages.stream({
    model: "claude-opus-4-8",
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    system: SYSTEM,
    messages: [{ role: "user", content: buildPrompt(input) }],
  });
  const message = await stream.finalMessage();
  const text = message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
  return { ...splitSections(text), dryRun: false };
}
