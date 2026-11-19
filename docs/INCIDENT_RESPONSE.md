# Incident Response & Secret Rotation

This document describes Twiddl535's incident response procedure and secret
rotation process. It is intended for maintainers and operators.

## Scope

Covers security incidents involving:
- Compromised or leaked credentials (Supabase keys, Brevo SMTP, session secrets)
- Unauthorized access to admin accounts or roster data
- Data leakage (daily answer, unpublished schedule, player PII)
- Injection, XSS, or broken access control vulnerabilities
- Denial of service or abuse (rate limit bypass, brute force)

## Severity Levels

| Severity | Definition | Response Time |
|----------|------------|---------------|
| Critical | Active exploitation, data breach, credential leak, answer/schedule exposure | Immediate (24/7) |
| High | Unauthorized access without confirmed data exposure, privilege escalation | 8 business hours |
| Medium | Potential vulnerability, no confirmed exploitation | 2 business days |
| Low | Informational, hardening opportunity | Next release cycle |

## Incident Response Process

### 1. Detect

Sources of detection:
- Application error logs (Vercel / platform logs)
- Scheduled job failure alerts (Supabase Cron)
- Email delivery failure alerts (Brevo)
- User reports
- Automated security scans (`npm audit`, dependency alerts)

### 2. Triage

Assign severity using the table above. Notify all maintainers via the
agreed channel (GitHub Security Advisories or email).

### 3. Contain

Immediate containment actions:
- **Compromised credentials**: Rotate the affected secret immediately (see
  Secret Rotation below). Revoke existing sessions/tokens if possible.
- **Unauthorized admin access**: Remove the attacker's admin membership from
  `admin_memberships`. Rotate their session.
- **Data leakage**: Take the affected endpoint offline if possible. Deploy a
  hotfix via Vercel.
- **Active exploit**: Block malicious IPs at the edge (Vercel WAF or
  equivalent).

### 4. Eradicate

- Deploy a patch that fixes the root cause.
- Remove any malicious data (e.g., fake roster entries, forged results).
- Audit `admin_audit_events` to determine the scope of the attacker's actions.

### 5. Recover

- Restore from clean backups if data was corrupted.
- Re-enable endpoints after verifying the fix.
- Monitor closely for recurrence.

### 6. Post-Incident Review

Within 5 business days, produce a written review covering:
- Timeline of detection, containment, and recovery
- Root cause
- Impact assessment (users affected, data exposed)
- Corrective actions and follow-up tickets

## Secret Rotation

### Secrets Managed

| Secret | Location | Rotation Trigger |
|--------|----------|------------------|
| Supabase Service Role Key | Supabase dashboard / Vercel env | On compromise, annually, or when a maintainer leaves |
| Supabase Anon Key | Supabase dashboard / Vercel env | On compromise |
| Brevo SMTP credentials | Brevo dashboard / Vercel env | On compromise, quarterly |
| Guest session secret | Vercel env (`GUEST_SESSION_SECRET`) | On compromise |
| CRON secret | Vercel env / Supabase cron config | On compromise |
| Admin bootstrap email | Vercel env (`ADMIN_BOOTSTRAP_EMAIL`) | Not a secret; rotate only if abused |

### Rotation Procedure

1. Generate a new secret value (32+ random characters).
2. Add the new secret to the staging environment as a new variable
   (e.g., `GUEST_SESSION_SECRET_NEW`).
3. Update application code if needed to read the new variable.
4. Deploy to staging and verify functionality.
5. Promote to production: set the new secret as the active variable in Vercel.
6. Verify production functionality.
7. Remove the old secret from all environments.
8. Record the rotation in `admin_audit_events` if applicable.

### Important Notes

- **Never** commit real secrets to Git. `.env*` files are gitignored.
- **Never** log secrets, magic links, or raw session tokens. The `logger`
  utility automatically redacts keys containing "token", "secret",
  "password", "key", "magiclink", or "session".
- Rotating `GUEST_SESSION_SECRET` invalidates all existing guest session
  cookies; guests will need to start a new session.
- Rotating the Supabase Service Role Key requires updating all environments
  (dev, staging, production) simultaneously to avoid downtime.

## Contacts

- Security issues: [GitHub Security Advisories]
- Infrastructure: [Vercel / Supabase dashboards]
- Email delivery: [Brevo dashboard]

## What Is NOT Covered

This document does not cover:
- Third-party dependency vulnerabilities beyond `npm audit` notifications
- Physical security of maintainers' devices
- Legal or regulatory breach notification requirements (consult counsel)
