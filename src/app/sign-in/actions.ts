"use server";

import type { CodeResult } from "@/core/auth/sign-in-code";
import { wire } from "@/wiring";

/**
 * Makes a sign-in code and emails it. Says "sent" only when the email provider
 * accepted the message; any failure comes back as an error for the form to show.
 */
export async function sendSignInCode(email: string): Promise<CodeResult> {
  try {
    return await wire().requestSignInCode(String(email ?? ""));
  } catch (err) {
    console.error("[sign-in] sending a code failed", err);
    return { ok: false, error: "Something went wrong on our side. Try again in a minute." };
  }
}
