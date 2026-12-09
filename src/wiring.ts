import { drizzle } from "drizzle-orm/d1";
import { D1Subscriptions } from "./adapters/d1/billing";
import { D1CodeThrottle, D1Users } from "./adapters/d1/users";
import { mailer } from "./adapters/email/mailer";
import { appEnv, appName, secret } from "./adapters/env";
import { createAuth } from "./adapters/auth/auth";
import { StripeGateway } from "./adapters/stripe/stripe-gateway";
import { DeleteAccount, RenameUser } from "./core/account/commands";
import { requestSignInCode } from "./core/auth/sign-in-code";
import { ApplyStripeEvent, billingFor, OpenBillingPortal, StartCheckout } from "./core/billing/commands";
import { FREE_PLAN, PLANS } from "./billing/plans";

/** Plan id -> Stripe price id, for every plan whose price secret is set. */
function priceIds(): Record<string, string> {
  const ids: Record<string, string> = {};
  for (const plan of PLANS) {
    const id = "priceEnv" in plan ? secret(plan.priceEnv) : undefined;
    if (id) ids[plan.id] = id;
  }
  return ids;
}

/**
 * The composition root: the one place that picks adapters and hands them to the
 * core. Pages, actions and routes call wire() and use what it returns.
 */
export function wire() {
  const db = drizzle(appEnv.DB);
  const stripeKey = secret("STRIPE_SECRET_KEY");
  const gateway = stripeKey ? new StripeGateway(stripeKey) : null;
  const subscriptions = new D1Subscriptions(db);
  const users = new D1Users(db);
  const billing = { subscriptions, gateway, priceIds: priceIds(), freePlan: FREE_PLAN.id };
  const auth = createAuth();

  return {
    appName: appName(),
    billingReady: gateway !== null && Object.keys(billing.priceIds).length > 0,
    webhookSecret: secret("STRIPE_WEBHOOK_SECRET") ?? "",
    requestSignInCode: (email: string) =>
      requestSignInCode(
        { email, appName: appName(), now: new Date() },
        {
          issuer: { issue: (e) => auth.api.createVerificationOTP({ body: { email: e, type: "sign-in" } }) },
          throttle: new D1CodeThrottle(db),
          mailer: mailer(),
        },
      ),
    billingFor: (userId: string) => billingFor(userId, billing),
    startCheckout: new StartCheckout(billing),
    openBillingPortal: new OpenBillingPortal(billing),
    applyStripeEvent: new ApplyStripeEvent(billing),
    renameUser: new RenameUser(users),
    deleteAccount: new DeleteAccount({ users, subscriptions, gateway }),
  };
}
