// Firecrawl web search + scrape (https://firecrawl.dev). One call searches the
// web and returns each result's page as clean markdown, so the extractor reads
// the real page instead of a search snippet.

export type WebPage = { url: string; title: string; markdown: string };

export const hasFirecrawl = () => Boolean(process.env.FIRECRAWL_API_KEY);

export async function searchAndScrape(query: string, limit = 5): Promise<WebPage[]> {
  const res = await fetch("https://api.firecrawl.dev/v1/search", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`,
    },
    body: JSON.stringify({
      query,
      limit,
      scrapeOptions: { formats: ["markdown"], onlyMainContent: true },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`Firecrawl ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const data: any[] = Array.isArray(json?.data) ? json.data : [];
  return data
    .map((d) => ({
      url: String(d.url ?? d.metadata?.sourceURL ?? ""),
      title: String(d.title ?? d.metadata?.title ?? d.url ?? ""),
      markdown: String(d.markdown ?? ""),
    }))
    .filter((p) => /^https?:\/\//.test(p.url) && p.markdown.length > 200);
}
