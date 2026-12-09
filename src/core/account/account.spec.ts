import { describe, expect, it } from "vitest";
import { aSubscription, FakeGateway, FakeSubscriptions, FakeUsers } from "../testing/fakes";
import { DeleteAccount, RenameUser } from "./commands";

describe("deleting an account", () => {
  describe("given a live subscription", () => {
    const gateway = new FakeGateway();
    const users = new FakeUsers();
    const cmd = new DeleteAccount({ users, subscriptions: new FakeSubscriptions([aSubscription()]), gateway });
    it("cancels it in Stripe", async () => {
      await cmd.execute({ userId: "u1" });
      expect(gateway.cancelled).toEqual(["sub_1"]);
    });
    it("removes the user", () => {
      expect(users.deleted).toEqual(["u1"]);
    });
  });

  describe("given a subscription that is already cancelled", () => {
    it("does not call Stripe", async () => {
      const gateway = new FakeGateway();
      const subscriptions = new FakeSubscriptions([aSubscription({ status: "canceled" })]);
      await new DeleteAccount({ users: new FakeUsers(), subscriptions, gateway }).execute({ userId: "u1" });
      expect(gateway.cancelled).toHaveLength(0);
    });
  });

  describe("given a free user", () => {
    it("removes the user", async () => {
      const users = new FakeUsers();
      await new DeleteAccount({ users, subscriptions: new FakeSubscriptions(), gateway: null }).execute({ userId: "u1" });
      expect(users.deleted).toEqual(["u1"]);
    });
  });
});

describe("renaming", () => {
  describe("given extra spaces", () => {
    it("saves the tidy name", async () => {
      const users = new FakeUsers();
      await new RenameUser(users).execute({ userId: "u1", name: "  Pat   Lee " });
      expect(users.names.get("u1")).toBe("Pat Lee");
    });
  });
  describe("given a blank name", () => {
    it("refuses it", async () => {
      expect((await new RenameUser(new FakeUsers()).execute({ userId: "u1", name: "   " })).ok).toBe(false);
    });
  });
});
