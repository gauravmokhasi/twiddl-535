# Deployment

## Environments

| Environment | Supabase Project | Hosting | Purpose |
|-------------|-----------------|---------|---------|
| Development | Local/dev project | localhost | Feature development |
| Staging | Separate Supabase project | Vercel preview | Pre-production testing |
| Production | Separate Supabase project | Vercel production | Live players |

## Deployment steps

1. Create separate Supabase projects for dev, staging, production.
2. Apply migrations: `npx supabase db push` (or via Supabase CLI/CI).
3. Set environment variables in Vercel (production/staging) and `.env.local` (dev).
4. Bootstrap the first admin user via the server-side script (no public signup path to admin).
5. Deploy to staging, run the full test suite, then promote to production.

## Rollback

- Revert the application code via git.
- Database rollback: each migration has a `DOWN` section; apply in reverse order.
- Rotate secrets immediately if any credential is suspected compromised.

## Monitoring

- Application errors (Vercel / platform logs)
- Scheduled job failures (Supabase Cron logs)
- Email delivery failures (Brevo logs)
- Database capacity (Supabase dashboard)

## Do NOT

- Deploy a publicly accessible unfinished app without auth and RLS.
- Commit `.env.local`, `.env.production`, or any real secrets.
- Expose the service-role key in client bundles or environment variables prefixed with `NEXT_PUBLIC_`.