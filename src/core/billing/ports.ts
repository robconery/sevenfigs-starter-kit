import type { SubscriptionRecord, SubscriptionSync } from "./model";

/** Our subscription rows, in the database. */
export interface Subscriptions {
  forUser(userId: string): Promise<SubscriptionRecord | null>;
  /** Remembers which Stripe customer belongs to a user, before they pay. */
  link(userId: string, customerId: string): Promise<void>;
  /** Applies a change from Stripe. Resolves false when no user has that customer id. */
  sync(change: SubscriptionSync): Promise<boolean>;
}

/** Stripe, or whatever takes payments. */
export interface PaymentGateway {
  createCustomer(input: { userId: string; email: string; name: string }): Promise<string>;
  checkoutUrl(input: { customerId: string; userId: string; priceId: string; successUrl: string; cancelUrl: string }): Promise<string>;
  portalUrl(input: { customerId: string; returnUrl: string }): Promise<string>;
  cancelNow(subscriptionId: string): Promise<void>;
}
