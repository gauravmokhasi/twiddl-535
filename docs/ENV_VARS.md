# Environment Variables

## Public (safe in browser — NEXT_PUBLIC_*)

| Variable | Description | Example |
|----------|-------------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | `https://xyz.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key (RLS-protected) | `eyJ...` |
| `NEXT_PUBLIC_SITE_URL` | Public site URL for callbacks/sharing | `https://twiddl535.vercel.app` |
| `NEXT_PUBLIC_POSTHOG_HOST` | PostHog API host | `https://us.posthog.com` |
| `NEXT_PUBLIC_POSTHOG_KEY` | PostHog public key | `phc_...` |

## Server-only (NEVER in browser, NEVER in git)

| Variable | Description | Example |
|----------|-------------|---------|
| `SUPABASE_SERVICE_ROLE_KEY` | Bypasses RLS — admin/scheduled jobs only | `eyJ...` |
| `BREVO_SMTP_HOST` | Brevo SMTP host | `smtp-relay.brevo.com` |
| `BREVO_SMTP_PORT` | Brevo SMTP port | `587` |
| `BREVO_SMTP_USER` | Brevo SMTP username | `user` |
| `BREVO_SMTP_PASSWORD` | Brevo SMTP password | `...` |
| `BREVO_FROM_EMAIL` | Sender email | `noreply@domain.com` |
| `BREVO_FROM_NAME` | Sender name | `Twiddl535` |
| `GUEST_SESSION_SECRET` | Secret for guest session cookies (min 32 chars) | `...` |
| `ADMIN_BOOTSTRAP_EMAIL` | First admin email | `gomoksh@gmail.com` |

## Environment

| Variable | Description | Values |
|----------|-------------|--------|
| `NODE_ENV` | Deployment environment | `development`, `staging`, `production` |
| `AUTH_CALLBACK_ALLOWLIST` | Comma-separated allowed auth callback URLs | `http://localhost:3000/auth/callback` |

## Per-environment setup

Create `.env.local` (development), `.env.staging` (staging), and set production
vars in your hosting provider (Vercel) / Supabase dashboard. Never commit real values.

See `.env.example` for a template.