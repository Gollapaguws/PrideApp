import nodemailer, { type Transporter } from "nodemailer";

/**
 * Mail delivery.
 *
 * Sign-in links go out by email over SMTP. Nothing is sent while the SMTP
 * settings are missing: the caller then falls back to logging the link, and the
 * API can still show it on the page for a demo build (see DEMO_SIGNIN_LINKS).
 *
 * SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM must all be set.
 */

type MailInput = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

function settings() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM?.trim();
  const port = Number(process.env.SMTP_PORT ?? 587);
  const secure = process.env.SMTP_SECURE === "1" || port === 465;

  if (!host || !user || !pass || !from || !Number.isFinite(port)) return null;
  return { host, port, secure, user, pass, from };
}

export function isMailConfigured() {
  return settings() !== null;
}

export function mailFrom() {
  return settings()?.from ?? null;
}

let cached: Transporter | null = null;

function transport() {
  const config = settings();
  if (!config) return null;
  if (!cached) {
    cached = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: { user: config.user, pass: config.pass },
      // A slow mail server must not hold a request open forever.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return cached;
}

/** Sends one message. Returns false when mail is not set up. Throws when the send fails. */
export async function sendMail(mail: MailInput): Promise<boolean> {
  const config = settings();
  const mailer = transport();
  if (!config || !mailer) return false;

  await mailer.sendMail({
    from: config.from,
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  });
  return true;
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export function signInMail(link: string, minutes: number): Omit<MailInput, "to"> {
  return {
    subject: "Your PrideApp.Site sign-in link",
    text: [
      "Use this link to sign in to PrideApp.Site:",
      "",
      link,
      "",
      `The link works once and lasts ${minutes} minutes.`,
      "If you did not ask for it, ignore this email. Nothing changes.",
      "",
      "PrideApp.Site is a proposal, not a live service.",
    ].join("\n"),
    html: `
      <p>Use this link to sign in to PrideApp.Site:</p>
      <p><a href="${link}">Sign in to PrideApp.Site</a></p>
      <p>The link works once and lasts ${minutes} minutes.<br />
      If you did not ask for it, ignore this email. Nothing changes.</p>
      <p style="color:#555;font-size:12px">PrideApp.Site is a proposal, not a live service.</p>
    `,
  };
}
