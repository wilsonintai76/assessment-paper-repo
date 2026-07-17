# Assessment Paper Repository — CoreVault

Manage, version, and secure academic examination materials.

**Live:** https://assessment-paper-repo.wilsonintai76.workers.dev

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite + Tailwind CSS 4 |
| Backend | Hono Framework on Cloudflare Workers |
| Database | Cloudflare D1 (SQLite) |
| File Storage | Cloudflare R2 |
| Cache | Cloudflare KV |

## Local Dev

```bash
npm install
npm run dev          # Frontend
npm run dev:worker   # API
```

## Deploy

```bash
npm run deploy       # Build + Deploy
npm run db:init      # Seed database
```

## Project Structure

```
src/components/      # React UI
src/lib/api.ts       # Frontend API client
worker/index.ts      # Hono worker entry
worker/routes/       # API routes (auth, users, papers, courses, invitations)
worker/db/schema.sql # D1 schema + seed data
shared/types.ts      # RPC shared types
wrangler.jsonc       # Cloudflare config
```
