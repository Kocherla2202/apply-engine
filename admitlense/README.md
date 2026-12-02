# AdmitLense

A free AI scholarship finder for students. It reads a student's whole profile (place, roots, family, faith, passions, path), turns each detail into targeted web searches, reads the real pages, and keeps only scholarships it can prove from the official source.

## Run

```bash
cd admitlense
npm install
npm run dev          # http://localhost:3050
```

It works with **no keys** in demo mode: it matches students against a curated catalog of real national and Illinois programs and shows every live search it would run.

For the live web hunt, copy `.env.example` to `.env` and set:

| Variable | What it unlocks |
|---|---|
| `FIRECRAWL_API_KEY` | Web search plus full-page scraping (firecrawl.dev) |
| `ANTHROPIC_API_KEY` | Claude plans the creative searches, reads pages, and outlines essays |
| `ADMITLENSE_ENCRYPTION_KEY` | **Required in production.** `npm run keygen` |
| `ADMITLENSE_TARGET_MATCHES` | Stop after this many verified matches (default 50) |

Live mode needs both Firecrawl and Anthropic keys.

## How it thinks

1. **Lens (`lib/lenses.ts`, `lib/ai.ts`).** Rules turn every profile field into searches: city and county funds, service clubs, state aid, the parent's employer and union, the major, each target college, activities, and (with consent) heritage, language, home district, community or caste, tribe, faith. Then Claude adds 15 to 20 sideways "street-smart" lenses, such as hospital-foundation awards for a parent who works at a hospital.
2. **Hunt (`lib/firecrawl.ts`).** Each lens is searched, and every result comes back as full-page markdown.
3. **Prove (`lib/engine.ts`).** Claude extracts awards from each page and must copy the eligibility sentence word for word. `quoteIsOnPage` discards anything whose quote isn't literally on the page. Claude is creative when planning searches and has no freedom when reading pages.
4. **Match (`lib/match.ts`).** Eligibility is checked by code, not by the model. Hard requirements exclude; local, heritage, and family-tie matches rank higher because fewer people apply.

## Privacy and security

- Heritage, caste, religion, income, family, and identity fields are **opt-in**. Without consent they are stripped before storage (`sanitizeProfile`).
- A second consent controls whether those details may be used as search terms. Searches and prompts never include the student's name, email, or address (`redactedProfile`).
- Every student record is encrypted with AES-256-GCM before it touches disk (`lib/crypto.ts`). Files are `0600` in a `0700` directory.
- Record IDs are 144-bit random tokens. **There are no accounts yet.** Anyone with the link can see that student's matches. Add login before you scale beyond the pilot.
- "Delete my data" removes the record completely.

## Assisted Apply ($2)

`/api/apply` builds a packet with pre-filled answers, a document checklist, and an essay outline drawn from the student's own stories. **The student reviews it and submits it themselves.** AdmitLense does not submit applications or write final essays on a student's behalf, because most scholarships require applicants to certify their own work and many prohibit third-party submission. Payment is **not wired yet**. Add Stripe Checkout in `app/api/apply/route.ts`, after the student confirms the price.

## Before production

- Move storage from `.data/` files to Postgres (store the same ciphertext).
- Add accounts (magic link), rate limits on `/api/scan`, and a per-student scan budget to cap Firecrawl and Claude spend.
- Add Stripe for packets.
- Get a school data agreement (FERPA) for partner schools, and parental consent for students under 13 (COPPA).
