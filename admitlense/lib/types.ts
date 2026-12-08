// Shared shapes for AdmitLense.

export type StudentProfile = {
  // Basics
  firstName: string;
  email: string;
  educationLevel: "high_school_senior" | "high_school_junior" | "undergrad" | "community_college" | "grad" | "other";
  gradYear: string;
  gpa: string; // free text, e.g. "3.7 unweighted"
  intendedMajor: string;
  targetColleges: string; // comma-separated

  // Geography ladder: every rung is its own pool of money
  city: string;
  county: string;
  state: string;
  country: string; // country of residence
  citizenship: string; // e.g. "US citizen", "permanent resident", "DACA", "international"

  // Heritage (all optional, consent-gated)
  ethnicity: string; // as the student describes it
  ancestryCountry: string; // e.g. "India"
  ancestryRegion: string; // state / province / district back home, e.g. "Andhra Pradesh, Guntur"
  tribeOrNation: string; // tribal enrollment or descendancy
  casteOrCommunity: string; // e.g. "SC", "Reddy", "Madiga", "Kayastha" as the student describes it
  languages: string; // comma-separated, e.g. "Telugu, Hindi"
  religion: string;

  // Family (optional)
  firstGen: boolean;
  householdIncomeBand: "" | "under_30k" | "30k_60k" | "60k_100k" | "100k_150k" | "over_150k";
  parentEmployers: string; // comma-separated
  parentUnions: string; // comma-separated
  militaryFamily: string; // "", "veteran parent", "active duty parent", "Gold Star"
  familyNotes: string; // anything else: single parent, siblings in college, foster care, refugee

  // Identity and circumstances (optional)
  gender: string;
  lgbtq: boolean;
  disability: string;

  // You
  activities: string; // clubs, sports, jobs, volunteering
  interests: string;
  stories: string; // hardships, achievements, things that make the student who they are

  // Consent
  consentSensitive: boolean; // ok to store heritage/family/identity fields (encrypted)
  consentSearchUse: boolean; // ok to use them as search terms (never paired with name/email)
};

export type Lens = {
  id: string;
  label: string; // the "dot" being connected, shown in the UI
  query: string; // what we actually search
  rationale: string; // why this could pay off
  source: "rules" | "ai";
};

export type Scholarship = {
  id: string;
  name: string;
  provider: string;
  url: string;
  amount: string; // human-readable; "varies" when unknown
  deadline: string; // human-readable; "check site" when unknown
  eligibilitySummary: string;
  evidenceQuote: string; // verbatim text from the source page
  requirements: string[]; // essays, transcripts, recommendation letters...
  tags: string[]; // matching tags, see lib/match.ts
  verified: "catalog" | "live_page";
};

export type Match = Scholarship & {
  score: number; // 0..100
  reasons: string[]; // which dots connected
  foundVia: string; // lens label
};

export type ScanEvent =
  | { type: "status"; message: string }
  | { type: "lens"; lens: Lens }
  | { type: "searching"; lensId: string; query: string }
  | { type: "page"; url: string; title: string }
  | { type: "rejected"; url: string; reason: string }
  | { type: "match"; match: Match }
  | { type: "done"; total: number; mode: "live" | "demo"; note: string }
  | { type: "error"; message: string };

// A scan runs in the background (up to ~15 minutes on Netlify) and writes its
// progress here; the scan page polls it. `token` stops anyone from starting
// the worker directly without going through /api/scan/[id] first.
export type ScanJob = {
  id: string; // same as the student id
  token: string;
  status: "queued" | "running" | "done" | "error";
  startedAt: string;
  updatedAt: string;
  events: ScanEvent[];
};

export type StudentRecord = {
  id: string;
  createdAt: string;
  profile: StudentProfile;
  matches: Match[];
  lastScanAt: string | null;
  packets: ApplyPacket[];
};

export type ApplyPacket = {
  id: string;
  scholarshipId: string;
  createdAt: string;
  status: "draft_ready" | "student_approved" | "submitted_by_student";
  prefill: { field: string; value: string }[];
  essayOutline: string;
  checklist: string[];
  priceUsd: number;
};

export const EMPTY_PROFILE: StudentProfile = {
  firstName: "",
  email: "",
  educationLevel: "high_school_senior",
  gradYear: "",
  gpa: "",
  intendedMajor: "",
  targetColleges: "",
  city: "",
  county: "",
  state: "",
  country: "United States",
  citizenship: "",
  ethnicity: "",
  ancestryCountry: "",
  ancestryRegion: "",
  tribeOrNation: "",
  casteOrCommunity: "",
  languages: "",
  religion: "",
  firstGen: false,
  householdIncomeBand: "",
  parentEmployers: "",
  parentUnions: "",
  militaryFamily: "",
  familyNotes: "",
  gender: "",
  lgbtq: false,
  disability: "",
  activities: "",
  interests: "",
  stories: "",
  consentSensitive: false,
  consentSearchUse: false,
};

// Fields that only get stored when the student opts in.
export const SENSITIVE_FIELDS: (keyof StudentProfile)[] = [
  "ethnicity",
  "ancestryCountry",
  "ancestryRegion",
  "tribeOrNation",
  "casteOrCommunity",
  "religion",
  "householdIncomeBand",
  "militaryFamily",
  "familyNotes",
  "gender",
  "lgbtq",
  "disability",
];
