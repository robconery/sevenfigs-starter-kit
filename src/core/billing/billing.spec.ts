import { describe, expect, it } from "vitest";
import { aSubscription, FakeGateway, FakeSubscriptions } from "../testing/fakes";
import { ApplyStripeEvent, billingFor, BillingOff, OpenBillingPortal, StartCheckout } from "./commands";
import { syncFromEvent, type StripeEvent } from "./model";

const priceIds = { pro: "price_pro" };
const planFor = (id: string) => (id === "price_pro" ? "pro" : null);
const origin = "https://app.test";
const who = { userId: "u1", email: "pat@example.com", name: "Pat", origin };

function subEvent(type: string, over: Record<string, unknown> = {}): StripeEvent {
  return {
    type,
    data: {
      object: {
        id: "sub_1",
        customer: "cus_1",
        status: "active",
        cancel_at_period_end: false,
        items: { data: [{ price: { id: "price_pro" }, current_period_end: 1_767_225_600 }] },
        ...over,
      },
    },
  };
}

describe("reading a Stripe subscription event", () => {
  describe("given an active subscription to the Pro price", () => {
    it("puts the customer on Pro", () => {
      expect(syncFromEvent(subEvent("customer.subscription.updated"), planFor, "free")?.plan).toBe("pro");
    });
    it("keeps the end of the paid period", () => {
      expect(syncFromEvent(subEvent("customer.subscription.updated"), planFor, "free")?.currentPeriodEnd).toEqual(new Date(1_767_225_600_000));
    });
  });

  describe("given the subscription was deleted", () => {
    it("drops the customer to the free plan", () => {
      expect(syncFromEvent(subEvent("customer.subscription.deleted"), planFor, "free")?.plan).toBe("free");
    });
  });

  describe("given payment never went through", () => {
    it("keeps the customer on the free plan", () => {
      expect(syncFromEvent(subEvent("customer.subscription.updated", { status: "incomplete_expired" }), planFor, "free")?.plan).toBe("free");
    });
  });

  describe("given a price that no plan uses", () => {
    it("falls back to the free plan", () => {
      const event = subEvent("customer.subscription.updated", { items: { data: [{ price: { id: "price_other" } }] } });
      expect(syncFromEvent(event, planFor, "free")?.plan).toBe("free");
    });
  });

  describe("given an event we do not act on", () => {
    it("returns nothing", () => {
      expect(syncFromEvent({ type: "invoice.paid", data: { object: {} } }, planFor, "free")).toBeNull();
    });
  });
});

describe("starting checkout", () => {
  describe("given Stripe keys are missing", () => {
    it("says billing is off", async () => {
      const cmd = new StartCheckout({ subscriptions: new FakeSubscriptions(), gateway: null, priceIds, freePlan: "free" });
      await expect(cmd.execute({ ...who, planId: "pro" })).rejects.toBeInstanceOf(BillingOff);
    });
  });

  describe("given the plan has no price id", () => {
    it("says billing is off", async () => {
      const cmd = new StartCheckout({ subscriptions: new FakeSubscriptions(), gateway: new FakeGateway(), priceIds: {}, freePlan: "free" });
      await expect(cmd.execute({ ...who, planId: "pro" })).rejects.toBeInstanceOf(BillingOff);
    });
  });

  describe("given a user who has never paid", () => {
    const gateway = new FakeGateway();
    const subscriptions = new FakeSubscriptions();
    const cmd = new StartCheckout({ subscriptions, gateway, priceIds, freePlan: "free" });
    it("creates their Stripe customer and links it", async () => {
      await cmd.execute({ ...who, planId: "pro" });
      expect((await subscriptions.forUser("u1"))?.stripeCustomerId).toBe("cus_u1");
    });
    it("checks out the plan's price", () => {
      expect(gateway.checkouts[0]).toMatchObject({ customerId: "cus_u1", priceId: "price_pro" });
    });
  });

  describe("given a user who already has a Stripe customer", () => {
    it("reuses it", async () => {
      const gateway = new FakeGateway();
      const cmd = new StartCheckout({ subscriptions: new FakeSubscriptions([aSubscription()]), gateway, priceIds, freePlan: "free" });
      await cmd.execute({ ...who, planId: "pro" });
      expect(gateway.customersCreated).toHaveLength(0);
    });
  });
});

describe("opening the billing portal", () => {
  describe("given a user with no billing account", () => {
    it("says there is nothing to manage", async () => {
      const cmd = new OpenBillingPortal({ subscriptions: new FakeSubscriptions(), gateway: new FakeGateway(), priceIds, freePlan: "free" });
      await expect(cmd.execute({ userId: "u1", origin })).rejects.toBeInstanceOf(BillingOff);
    });
  });
});

describe("applying a webhook event", () => {
  describe("given a customer we linked at checkout", () => {
    it("moves them to the plan they paid for", async () => {
      const subscriptions = new FakeSubscriptions();
      await subscriptions.link("u1", "cus_1");
      await new ApplyStripeEvent({ subscriptions, gateway: null, priceIds, freePlan: "free" }).execute(subEvent("customer.subscription.created"));
      expect((await billingFor("u1", { subscriptions, freePlan: "free" })).planId).toBe("pro");
    });
  });

  describe("given a customer we have never seen", () => {
    it("reports an unknown customer", async () => {
      const cmd = new ApplyStripeEvent({ subscriptions: new FakeSubscriptions(), gateway: null, priceIds, freePlan: "free" });
      expect(await cmd.execute(subEvent("customer.subscription.created"))).toBe("unknown-customer");
    });
  });
});

describe("the plan shown on the account page", () => {
  describe("given no subscription row", () => {
    it("is the free plan", async () => {
      expect((await billingFor("u1", { subscriptions: new FakeSubscriptions(), freePlan: "free" })).planId).toBe("free");
    });
  });
  describe("given a cancelled subscription", () => {
    it("is the free plan", async () => {
      const subscriptions = new FakeSubscriptions([aSubscription({ status: "canceled" })]);
      expect((await billingFor("u1", { subscriptions, freePlan: "free" })).planId).toBe("free");
    });
  });
});
