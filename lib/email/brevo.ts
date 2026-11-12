/**
 * Brevo SMTP client — server-only.
 *
 * Uses nodemailer-compatible transport with Brevo's SMTP relay.
 * All credentials come from server-side environment variables only.
 */

import nodemailer, { type Transporter } from "nodemailer";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logging";

let transporter: Transporter | null = null;

// Re-export type for consumers
export type { Transporter };

function getTransporter(): Transporter {
  if (transporter) return transporter;

  const env = getEnv();
  if (!env.BREVO_SMTP_HOST || !env.BREVO_SMTP_USER || !env.BREVO_SMTP_PASSWORD) {
    throw new Error(
      "[email] Brevo SMTP not configured. Set BREVO_SMTP_HOST, BREVO_SMTP_USER, BREVO_SMTP_PASSWORD."
    );
  }

  transporter = nodemailer.createTransport({
    host: env.BREVO_SMTP_HOST,
    port: parseInt(env.BREVO_SMTP_PORT || "587", 10),
    secure: false, // STARTTLS on port 587
    auth: {
      user: env.BREVO_SMTP_USER,
      pass: env.BREVO_SMTP_PASSWORD,
    },
  });

  return transporter;
}

export interface EmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  replyTo?: string;
}

/**
 * Send an email via Brevo SMTP.
 *
 * Never logs the recipient email, subject, or body content — only a
 * redacted confirmation that an email was attempted.
 */
export async function sendEmail(options: EmailOptions): Promise<void> {
  const env = getEnv();
  const t = getTransporter();

  const mailOptions = {
    from: `"${env.BREVO_FROM_NAME || "Twiddl535"}" <${env.BREVO_FROM_EMAIL}>`,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
    ...(options.replyTo ? { replyTo: options.replyTo } : {}),
  };

  try {
    await t.sendMail(mailOptions);
    logger({
      level: "info",
      message: "[email] sent",
      service: "twiddl535",
      // Redact recipient - only log domain for debugging
      recipient_domain: options.to.split("@").pop() ?? "unknown",
      subject_length: options.subject?.length ?? 0,
    });
  } catch (err) {
    logger({
      level: "error",
      message: "[email] send failed",
      service: "twiddl535",
      recipient_domain: options.to.split("@").pop() ?? "unknown",
      error: err instanceof Error ? err.message : "unknown",
    });
    throw err;
  }
}