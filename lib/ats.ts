// Job discovery via the public, compliant JSON endpoints of the three big
// startup ATS platforms. No auth, no scraping, no browser needed.

export type AtsJob = {
  externalId: string;
  title: string;
  location: string;
  url: string;
  description: string;
  postedAt: Date | null;
};

function stripHtml(html: string): string {
  return html
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<\/(p|div|li|h[1-6]|br)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const MAX_DESC = 15000;

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.json();
}

async function fetchGreenhouse(slug: string): Promise<AtsJob[]> {
  const data = await fetchJson(
    `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`
  );
  return (data.jobs ?? []).map((j: any) => ({
    externalId: String(j.id),
    title: j.title ?? "",
    location: j.location?.name ?? "",
    url: j.absolute_url ?? "",
    description: stripHtml(j.content ?? "").slice(0, MAX_DESC),
    postedAt: j.updated_at ? new Date(j.updated_at) : null,
  }));
}

async function fetchLever(slug: string): Promise<AtsJob[]> {
  const data = await fetchJson(
    `https://api.lever.co/v0/postings/${slug}?mode=json`
  );
  return (Array.isArray(data) ? data : []).map((j: any) => ({
    externalId: String(j.id),
    title: j.text ?? "",
    location: j.categories?.location ?? "",
    url: j.hostedUrl ?? "",
    description: String(j.descriptionPlain ?? stripHtml(j.description ?? "")).slice(0, MAX_DESC),
    postedAt: j.createdAt ? new Date(j.createdAt) : null,
  }));
}

async function fetchAshby(slug: string): Promise<AtsJob[]> {
  const data = await fetchJson(
    `https://api.ashbyhq.com/posting-api/job-board/${slug}?includeCompensation=false`
  );
  return (data.jobs ?? []).map((j: any) => ({
    externalId: String(j.id),
    title: j.title ?? "",
    location: j.location ?? "",
    url: j.jobUrl ?? j.applyUrl ?? "",
    description: String(j.descriptionPlain ?? stripHtml(j.descriptionHtml ?? "")).slice(0, MAX_DESC),
    postedAt: j.publishedAt ? new Date(j.publishedAt) : null,
  }));
}

export async function fetchJobsForCompany(ats: string, slug: string): Promise<AtsJob[]> {
  switch (ats) {
    case "GREENHOUSE":
      return fetchGreenhouse(slug);
    case "LEVER":
      return fetchLever(slug);
    case "ASHBY":
      return fetchAshby(slug);
    default:
      throw new Error(`Unknown ATS: ${ats}`);
  }
}

// Simple keyword-overlap match score (0-100). Claude handles the deep analysis
// later; this just ranks the feed.
export function matchScore(profileText: string, job: { title: string; description: string }): number {
  const keywords = profileText
    .toLowerCase()
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
  if (keywords.length === 0) return 0;
  const haystack = (job.title + " " + job.description).toLowerCase();
  let hits = 0;
  for (const kw of keywords) {
    if (haystack.includes(kw)) hits++;
  }
  return Math.min(100, Math.round((hits / keywords.length) * 130));
}
