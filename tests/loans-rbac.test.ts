import { beforeEach, describe, expect, it } from "vitest";
import { DomainError } from "@/lib/domain";
import { LendLoopStore } from "@/lib/store";

describe("LendLoop RBAC, data minimization, and loan state transitions", () => {
  let store: LendLoopStore;

  beforeEach(() => {
    delete process.env.N8N_REQUEST_WEBHOOK_URL;
    store = new LendLoopStore(true);
  });

  it("enforces public data minimization (name and category only, zero owner details)", () => {
    const publicList = store.listPublicTools();
    expect(publicList.length).toBeGreaterThan(0);
    for (const item of publicList) {
      expect(Object.keys(item).sort()).toEqual(["category", "id", "name"]);
      expect((item as unknown as Record<string, unknown>).ownerId).toBeUndefined();
      expect((item as unknown as Record<string, unknown>).ownerName).toBeUndefined();
    }
  });

  it("prevents users from editing or deleting another user's listing, while allowing admin deletion", () => {
    const alice = store.getUserById("user_alice")!;
    const bob = store.getUserById("user_bob")!;
    const admin = store.getUserById("user_admin")!;

    // Bob tries to edit Alice's drill
    expect(() =>
      store.updateTool(bob, "tool_drill", {
        name: "Hacked Drill",
        category: "power_tools",
        condition: "good",
        description: "Should fail RBAC",
      })
    ).toThrowError(DomainError);

    // Bob tries to delete Alice's drill
    expect(() => store.deleteTool(bob, "tool_drill")).toThrowError(DomainError);

    // Admin can delete any non-active-loan listing
    const res = store.deleteTool(admin, "tool_drill");
    expect(res.deletedId).toBe("tool_drill");
    expect(alice.id).toBe("user_alice");
  });

  it("restricts Trusted Lender badge and viewing all loans strictly to admin", () => {
    const alice = store.getUserById("user_alice")!;
    const bob = store.getUserById("user_bob")!;
    const admin = store.getUserById("user_admin")!;

    expect(() => store.setTrustedLender(alice, bob.id, true)).toThrowError(DomainError);
    expect(() => store.listLoansForActor(alice, "all")).toThrowError(DomainError);

    const updatedBob = store.setTrustedLender(admin, bob.id, true);
    expect(updatedBob.trustedLender).toBe(true);
    expect(store.listLoansForActor(admin, "all").length).toBeGreaterThanOrEqual(2);
  });

  it("enforces full loan lifecycle transitions and rejects invalid actions", async () => {
    const alice = store.getUserById("user_alice")!;
    const bob = store.getUserById("user_bob")!;

    // Cannot borrow your own tool
    await expect(
      store.requestLoan(alice, {
        toolId: "tool_drill",
        startDate: "2027-01-10",
        endDate: "2027-01-12",
      })
    ).rejects.toThrowError(DomainError);

    // Invalid date range rejected
    await expect(
      store.requestLoan(bob, {
        toolId: "tool_stand_mixer",
        startDate: "2027-01-15",
        endDate: "2027-01-10",
      })
    ).rejects.toThrowError(DomainError);

    // Bob and Maya both request Alice's stand mixer for overlapping dates while pending
    const loan = await store.requestLoan(bob, {
      toolId: "tool_stand_mixer",
      startDate: "2027-01-10",
      endDate: "2027-01-12",
      note: "Weekend baking",
    });
    expect(loan.status).toBe("requested");

    const overlapping = await store.requestLoan(
      store.getUserById("user_admin")!,
      {
        toolId: "tool_stand_mixer",
        startDate: "2027-01-11",
        endDate: "2027-01-14",
      }
    );

    // Borrower (Bob) cannot approve his own request
    await expect(store.transitionLoan(bob, loan.id, "approve")).rejects.toThrowError(
      DomainError
    );

    // Owner (Alice) approves Bob's loan
    const approved = await store.transitionLoan(alice, loan.id, "approve");
    expect(approved.status).toBe("approved");

    // Overlapping pending request cannot be approved while loan is active
    await expect(
      store.transitionLoan(alice, overlapping.id, "approve")
    ).rejects.toThrowError(DomainError);

    // New request during booked window is also rejected immediately
    await expect(
      store.requestLoan(store.getUserById("user_admin")!, {
        toolId: "tool_stand_mixer",
        startDate: "2027-01-11",
        endDate: "2027-01-12",
      })
    ).rejects.toThrowError(DomainError);

    // Owner can decline overlapping request
    const declined = await store.transitionLoan(alice, overlapping.id, "decline");
    expect(declined.status).toBe("declined");

    // Cannot mark declined loan returned
    await expect(
      store.transitionLoan(alice, declined.id, "mark_returned")
    ).rejects.toThrowError(DomainError);

    // Borrower marks approved loan returned
    const returned = await store.transitionLoan(bob, loan.id, "mark_returned");
    expect(returned.status).toBe("returned");
  });
});
