import { verifyStripeSignature } from "@/adapters/stripe/signature";
import type { StripeEvent } from "@/core/billing/model";
import { wire } from "@/wiring";

/**
 * Stripe calls this when a subscription starts, changes or ends. The signature is
 * checked against the raw body before anything is read. Add this URL in the Stripe
 * dashboard (Developers -> Webhooks) with the customer.subscription.* events.
 */
export async function POST(req: Request) {
  const app = wire();
  const body = await req.text();
  if (!(await verifyStripeSignature(body, req.headers.get("stripe-signature"), app.webhookSecret))) {
    return new Response("Invalid signature", { status: 400 });
  }
  const event = JSON.parse(body) as StripeEvent & { id?: string };
  const outcome = await app.applyStripeEvent.execute(event);
  if (outcome === "unknown-customer") console.warn(`[stripe] ${event.type} ${event.id ?? ""} is for a customer we don't know`);
  return Response.json({ received: true, outcome });
}
