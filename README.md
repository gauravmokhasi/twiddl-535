# Twiddl535

A secure daily guessing game about members of the United States Congress. One daily puzzle, identical for all players, resetting at midnight America/New_York.

## Stack

- Next.js 15 (App Router), TypeScript, Tailwind CSS
- Supabase (Postgres, Auth, Cron, Storage)
- Brevo SMTP (server-side only)
- Vitest + Testing Library
- Vercel hosting
- PostHog (privacy-conscious analytics)

## Prerequisites

- Node.js 20+
- npm
- A Supabase account/project
- A Brevo SMTP account (for emails)
- A PostHog account (optional, for analytics)

## Local Development

1. Copy `.env.example` to `.env.local` and fill in real values:
   ```bash
   cp .env.example .env.local
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open http://localhost:3000

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type check |
| `npm run test` | Run Vitest test suite |
| `npm run test:watch` | Run Vitest in watch mode |

## Environment Variables

See `.env.example` for all variables. Server-only secrets (Supabase service role key, Brevo SMTP credentials, guest session secret) must **never** be committed or exposed to the browser.

## Project Structure

```
src/            # UI, domain logic, server services, database access
supabase/       # Database migrations (versioned SQL)
tests/          # Automated tests (domain, services, RLS, routes)
docs/           # Architecture, deployment, security, env docs
```

## Security

- Row Level Security on all tables (default deny)
- Service-role key server-only, never in client bundles
- Secure, HttpOnly, SameSite cookies for sessions
- Rate limiting on auth, autocomplete, guess submission, and admin actions
- Structured logging without secrets or PII
- CSP and secure baseline headers

See `docs/SECURITY.md` for details.

## Deployment

See `docs/DEPLOYMENT.md` for staging and production deployment procedures.

## License

Private
