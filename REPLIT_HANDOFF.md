# ApplyEngine: handoff brief for Replit Agent

You are continuing an existing, working codebase. Do not rebuild it. Read this file and README.md before changing anything.

## What already works (do not break)

- Next.js App Router + Prisma + SQLite, dev server on port 3040.
- Job discovery from the PUBLIC JSON endpoints of Greenhouse, Lever, and Ashby (`lib/ats.ts`). Verified live: 2,300+ real postings from 6 seeded companies. This is the compliant path. Never add scraping, headless browsers, or anything that bypasses CAPTCHAs or bot detection.
- Keyword match scoring per job (`matchScore` in `lib/ats.ts`).
- AI artifact generation (`lib/claude.ts`): one Claude call (model `claude-opus-4-8`, adaptive thinking, streaming) produces 4 artifacts per application: tailored resume, cover letter, Value Memo, and interview prototype spec. Falls back to labeled dry-run placeholders when `ANTHROPIC_API_KEY` is missing. Keep this dry-run fallback forever.
- The Value Memo is the product's core differentiator. Its prompt infers the expensive business problem behind the hire, a hidden cost leak, a solution using the candidate's real skills, and 90-day metrics, using the company's OTHER open roles as a strategy signal. Do not water this prompt down.
- Approve flow is dry-run only: writes a JSON receipt, submits nothing to employers. Keep it that way unless the owner explicitly enables live submission.
- Pages: dashboard (/), job feed (/jobs), applications list and detail, profile editor.

## Setup on Replit

1. `npm install`
2. Create a Replit PostgreSQL database, then in `prisma/schema.prisma` change `provider = "sqlite"` to `provider = "postgresql"` and set `DATABASE_URL` from the Replit database secret. SQLite does not survive Autoscale deploys.
3. `npx prisma db push && npx prisma generate && npm run seed`
4. Secrets: `ANTHROPIC_API_KEY` (Anthropic Claude API), `DATABASE_URL`.
5. Dev: `npm run dev` (port 3040). Deploy: build and run commands are in `.replit`.

## Build next, in this order

1. **Multi-user accounts.** Email magic-link or simple email+password auth. Each user gets their own Profile, applications, and match scores. Companies and Jobs stay shared/global. Add `userId` to Profile and Application; matchScore moves to a per-user JobMatch table.
2. **Polling worker.** Replit Scheduled Deployment (or a cron route protected by a secret) that runs the sync logic from `app/api/sync/route.ts` every 15 minutes and recomputes match scores for all users. Speed is the feature: users should see postings within minutes of going live.
3. **Notifications.** Email each user their new 70%+ matches (Resend or similar). Daily digest plus instant alert for 85%+.
4. **Company management UI.** Let users add companies by pasting a careers URL; auto-detect ATS type from the URL (greenhouse.io / lever.co / ashbyhq.com patterns) and extract the slug.
5. **Per-user usage caps.** Track Claude generations per user per month (default cap 30) so 350 free users cannot blow up API costs.
6. Only after all of the above and explicit owner approval: live tier-1 submission behind a per-user opt-in flag, with graceful fallback to "apply manually with this packet" whenever an endpoint requires CAPTCHA or login. Never attempt to bypass or automate around CAPTCHAs or bot detection.

## Rules

- No em dashes in any copy or generated content.
- Resumes are PII: never log them, never send them anywhere except the Claude API during generation.
- Keep everything working keyless (dry-run) so the app can be demoed without secrets.
- Match the existing code style: TypeScript, App Router server components, Prisma, plain CSS in globals.css.
