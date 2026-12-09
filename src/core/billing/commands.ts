import { effectivePlan, syncFromEvent, type StripeEvent } from "./model";
import type { PaymentGateway, Subscriptions } from "./ports";

/** Billing has no keys, or the plan has no price id. The account page explains it. */
export class BillingOff extends Error {
  constructor(reason = "Billing isn't set up yet.") {
    super(reason);
  }
}

type Billing = {
  subscriptions: Subscriptions;
  /** Null when Stripe keys are missing. */
  gateway: PaymentGateway | null;
  /** Plan id -> Stripe price id, for plans that have one configured. */
  priceIds: Record<string, string>;
  freePlan: string;
};

/** Sends someone to Stripe Checkout for a plan. Makes their Stripe customer the first time. */
export class StartCheckout {
  constructor(private readonly b: Billing) {}

  async execute(input: { userId: string; email: string; name: string; planId: string; origin: string }): Promise<string> {
    const { gateway, subscriptions, priceIds } = this.b;
    if (!gateway) throw new BillingOff();
    const priceId = priceIds[input.planId];
    if (!priceId) throw new BillingOff(`The ${input.planId} plan has no Stripe price yet.`);

    let customerId = (await subscriptions.forUser(input.userId))?.stripeCustomerId;
    if (!customerId) {
      customerId = await gateway.createCustomer({ userId: input.userId, email: input.email, name: input.name });
      await subscriptions.link(input.userId, customerId);
    }
    return gateway.checkoutUrl({
      customerId,
      userId: input.userId,
      priceId,
      successUrl: `${input.origin}/account?checkout=done`,
      cancelUrl: `${input.origin}/account`,
    });
  }
}

/** Sends a paying customer to Stripe's portal to change card, plan or cancel. */
export class OpenBillingPortal {
  constructor(private readonly b: Billing) {}

  async execute(input: { userId: string; origin: string }): Promise<string> {
    if (!this.b.gateway) throw new BillingOff();
    const record = await this.b.subscriptions.forUser(input.userId);
    if (!record) throw new BillingOff("There's no billing account yet. Pick a plan first.");
    return this.b.gateway.portalUrl({ customerId: record.stripeCustomerId, returnUrl: `${input.origin}/account` });
  }
}

/** Applies a verified Stripe webhook event. Returns what happened, for the log. */
export class ApplyStripeEvent {
  constructor(private readonly b: Billing) {}

  async execute(event: StripeEvent): Promise<"applied" | "ignored" | "unknown-customer"> {
    const planFor = (priceId: string) => Object.entries(this.b.priceIds).find(([, p]) => p === priceId)?.[0] ?? null;
    const change = syncFromEvent(event, planFor, this.b.freePlan);
    if (!change) return "ignored";
    return (await this.b.subscriptions.sync(change)) ? "applied" : "unknown-customer";
  }
}

export type BillingView = {
  planId: string;
  status: string;
  renewsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  canManage: boolean;
};

/** What the account page shows about someone's plan. */
export async function billingFor(userId: string, b: Pick<Billing, "subscriptions" | "freePlan">): Promise<BillingView> {
  const record = await b.subscriptions.forUser(userId);
  if (!record) return { planId: b.freePlan, status: "none", renewsAt: null, cancelAtPeriodEnd: false, canManage: false };
  return {
    planId: effectivePlan(record.plan, record.status, b.freePlan),
    status: record.status,
    renewsAt: record.currentPeriodEnd,
    cancelAtPeriodEnd: record.cancelAtPeriodEnd,
    canManage: record.stripeSubscriptionId !== null,
  };
}
