import { eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { SubscriptionSync } from "../../core/billing/model";
import type { Subscriptions } from "../../core/billing/ports";
import { subscription } from "../../db/schema";

export class D1Subscriptions implements Subscriptions {
  constructor(private readonly db: DrizzleD1Database) {}

  async forUser(userId: string) {
    const [row] = await this.db.select().from(subscription).where(eq(subscription.userId, userId)).limit(1);
    return row ?? null;
  }

  async link(userId: string, customerId: string) {
    await this.db
      .insert(subscription)
      .values({ userId, stripeCustomerId: customerId, updatedAt: new Date() })
      .onConflictDoUpdate({ target: subscription.userId, set: { stripeCustomerId: customerId, updatedAt: new Date() } });
  }

  async sync(c: SubscriptionSync) {
    const updated = await this.db
      .update(subscription)
      .set({
        stripeSubscriptionId: c.subscriptionId,
        plan: c.plan,
        status: c.status,
        currentPeriodEnd: c.currentPeriodEnd,
        cancelAtPeriodEnd: c.cancelAtPeriodEnd,
        updatedAt: new Date(),
      })
      .where(eq(subscription.stripeCustomerId, c.customerId))
      .returning({ userId: subscription.userId });
    return updated.length > 0;
  }
}
