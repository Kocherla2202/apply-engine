# ApplyEngine

Job application engine: watches company career boards, ranks fresh postings against your profile, and generates a tailored application package for each role, including the Value Memo (the costly business problem behind the hire, the hidden leak, how you'd solve it) and a weekend prototype spec to demo in the interview.

## Stack

Next.js (App Router) + Prisma + SQLite + Claude API (claude-opus-4-8). Port 3040.

## Run

```bash
npm install
npx prisma db push && npx prisma generate
npm run seed        # 6 demo companies + default profile
npm run dev         # http://localhost:3040
```

Runs keyless in dry-run mode: job discovery and the whole workflow are live, AI artifacts are labeled placeholders. Add `ANTHROPIC_API_KEY` to `.env` to generate real resumes, cover letters, value memos, and prototype specs.

## How it works

- **Discovery (tier 1, compliant):** polls the public JSON endpoints of Greenhouse (`boards-api.greenhouse.io`), Lever (`api.lever.co/v0/postings`), and Ashby (`api.ashbyhq.com/posting-api`). No scraping, no auth, no browser.
- **Matching:** keyword overlap between your profile skills and each posting, 0 to 100.
- **Prepare:** one Claude call per role produces four artifacts. The prompt includes the company's other open roles, since the hiring pattern reveals strategy and pain points.
- **Approve and submit:** currently always dry-run. It records a receipt of what would be submitted and sends nothing to the employer. Live tier-1 submission and the browser-extension assist tier come later.

## Roadmap

1. Real Claude generation (add key)
2. Scheduled polling worker (fresh postings within minutes, "first 10 applicants" advantage)
3. Multi-user (currently single profile)
4. Tier-1 live submit behind an explicit flag, with per-company fallback when a CAPTCHA appears
5. Chrome extension for assisted autofill on Workday and friends (user present, user clicks submit)
