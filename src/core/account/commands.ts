import type { PaymentGateway, Subscriptions } from "../billing/ports";
import type { Users } from "./ports";

export const MAX_NAME = 80;

/** Trims a display name. Null when it is empty or too long. */
export function cleanName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, " ");
  return name.length > 0 && name.length <= MAX_NAME ? name : null;
}

export class RenameUser {
  constructor(private readonly users: Users) {}

  async execute(input: { userId: string; name: string }): Promise<{ ok: true } | { ok: false; error: string }> {
    const name = cleanName(input.name);
    if (!name) return { ok: false, error: `Use 1 to ${MAX_NAME} characters.` };
    await this.users.rename(input.userId, name);
    return { ok: true };
  }
}

/**
 * Deletes an account. A live Stripe subscription is cancelled first, so nobody
 * is billed for an account that no longer exists.
 */
export class DeleteAccount {
  constructor(private readonly d: { users: Users; subscriptions: Subscriptions; gateway: PaymentGateway | null }) {}

  async execute(input: { userId: string }): Promise<void> {
    const record = await this.d.subscriptions.forUser(input.userId);
    const subscriptionId = record?.status !== "canceled" ? record?.stripeSubscriptionId : null;
    if (subscriptionId && this.d.gateway) await this.d.gateway.cancelNow(subscriptionId);
    await this.d.users.delete(input.userId);
  }
}
