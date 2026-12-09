import type { Mail, Mailer } from "../shared/ports";

/** Creates and stores a one-time code for an email and returns it. */
export interface CodeIssuer {
  issue(email: string): Promise<string>;
}

/** When the last code for this email was made, or null if there is none. */
export interface CodeThrottle {
  lastIssuedAt(email: string): Promise<Date | null>;
}

export type CodeResult = { ok: true; email: string } | { ok: false; error: string };

/** How long someone waits before asking for another code. */
export const RESEND_WAIT_MS = 30_000;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && EMAIL.test(email) ? email : null;
}

export function signInCodeMail(appName: string, to: string, code: string): Mail {
  return {
    to,
    subject: `Your ${appName} sign-in code: ${code}`,
    text: `Your sign-in code is ${code}\n\nIt works for 5 minutes. If you did not ask for it, you can ignore this email.`,
    html: `<p>Your sign-in code is</p><p style="font-size:28px;font-weight:700;letter-spacing:6px;font-family:monospace">${code}</p><p>It works for 5 minutes. If you did not ask for it, you can ignore this email.</p>`,
  };
}

/**
 * Issues a sign-in code and emails it. Reports success only when the mailer
 * says the email was accepted, so the screen never claims a code was sent
 * when it was not.
 */
export async function requestSignInCode(
  input: { email: string; appName: string; now: Date },
  deps: { issuer: CodeIssuer; throttle: CodeThrottle; mailer: Mailer },
): Promise<CodeResult> {
  const email = normalizeEmail(input.email);
  if (!email) return { ok: false, error: "That doesn't look like an email address." };

  const last = await deps.throttle.lastIssuedAt(email);
  if (last) {
    const wait = Math.ceil((RESEND_WAIT_MS - (input.now.getTime() - last.getTime())) / 1000);
    if (wait > 0) return { ok: false, error: `We just sent a code. Ask again in ${wait} seconds.` };
  }

  let code: string;
  try {
    code = await deps.issuer.issue(email);
  } catch {
    return { ok: false, error: "We couldn't make a code just now. Try again in a minute." };
  }

  const sent = await deps.mailer.send(signInCodeMail(input.appName, email, code));
  if (!sent) return { ok: false, error: "We couldn't send the email. Check the address and try again." };
  return { ok: true, email };
}
