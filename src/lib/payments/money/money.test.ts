// Unit tests of the money system (CLAUDE.md "Geldsystem"): `npm run test:money` (node:test via tsx). One House for all: rent €3,000 for
// March 2027 (30 nights), four places – Best · Standard · Standard · Cozy (factors 1.15 · 1 · 1 · 0.85, Σ 4) –, cap base €900, deposit 20 %,
// start check 7 days before, Simpulo 10 %, 48 h to leave for free.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HouseMoney } from "./houseMoney";
import type { HouseMoneyPlan, Member } from "./model";
import { MockPaymentProvider } from "./mockProvider";
import { balanceOf, capFor, depositFor, estimatedShare, finalShares, houseBalance, lateJoinAfterStart, splitExact, startCheckDate, startCheckOf, withdrawalOf } from "./rules";

const plan: HouseMoneyPlan = {
  houseId: "h1",
  hostId: "host",
  rentTotal: 3000,
  currency: "EUR",
  startDate: "2027-03-01",
  endDate: "2027-03-31",
  places: ["best", "standard", "standard", "cozy"],
  factors: { cozy: 0.85, standard: 1, best: 1.15, shared: 0.6 },
  capBase: 900,
  depositPercent: 20,
  startCheckDays: 7,
  minCrew: 3,
  hostFeePerPerson: 0,
  feePercent: 10,
  freeWithdrawHours: 48,
};
const whole = { from: plan.startDate, to: plan.endDate };
const m = (userId: string, tier: Member["tier"], extra: Partial<Member> = {}): Member => ({ userId, tier, ...whole, acceptedAt: "2027-01-10T10:00:00Z", status: "in", ...extra });

describe("prices", () => {
  it("splits exactly, the largest remainders get the leftover", () => {
    assert.deepEqual(splitExact(100, [1, 1, 1]), [34, 33, 33]);
    assert.equal(splitExact(3000, [34.5, 30, 30, 25.5]).reduce((a, b) => a + b, 0), 3000);
  });
  it("estimates a share by tier and takes 20 % as deposit", () => {
    assert.equal(estimatedShare(plan, "standard"), 750);
    assert.equal(estimatedShare(plan, "best"), 863);
    assert.equal(depositFor(plan, "standard"), 150);
    assert.equal(depositFor(plan, "cozy"), 128);
  });
  it("final shares add up to the rent when nobody is capped", () => {
    const { shares, hostCarries } = finalShares(plan, [m("a", "best"), m("b", "standard"), m("c", "standard"), m("d", "cozy")]);
    assert.deepEqual(shares.map((s) => s.share), [863, 750, 750, 637]);
    assert.equal(hostCarries, 0);
  });
  it("caps each person at factor × the cap base – the host carries the rest", () => {
    assert.equal(capFor(plan, m("a", "best")), 1035);
    const { shares, hostCarries } = finalShares(plan, [m("a", "best"), m("b", "standard"), m("d", "cozy")]);
    assert.deepEqual(shares.map((s) => [s.share, s.capped]), [[1035, true], [900, true], [765, true]]);
    assert.equal(hostCarries, 300);
  });
  it("counts days: someone there half the time pays half the weight", () => {
    const { shares } = finalShares(plan, [m("a", "standard"), m("b", "standard", { from: "2027-03-16" })]);
    assert.deepEqual(shares.map((s) => s.share), [900, 450]); // capped at 900 / 450; rent 3000 → host carries the rest
  });
  it("has the start check 7 days before", () => assert.equal(startCheckDate(plan), "2027-02-22"));
});

describe("start check, late joiners, leaving", () => {
  const ledgerWithDeposits = (users: Member[]) =>
    users.map((u, i) => ({ id: `d${i}`, houseId: "h1", type: "deposit" as const, userId: u.userId, amount: depositFor(plan, u.tier), currency: "EUR", status: "succeeded" as const, at: u.acceptedAt }));
  it("charges the rest: final share − deposit", () => {
    const crew = [m("a", "best"), m("b", "standard"), m("c", "standard"), m("d", "cozy")];
    const rows = startCheckOf(plan, crew, ledgerWithDeposits(crew)).rows;
    assert.deepEqual(rows.map((r) => r.rest), [863 - 173, 750 - 150, 750 - 150, 637 - 128]);
  });
  it("a late joiner after the start check pays their days, the others get the difference back", () => {
    const crew = [m("a", "standard"), m("b", "standard"), m("c", "standard")];
    const paid = crew.map((u, i) => ({ id: `r${i}`, houseId: "h1", type: "rest" as const, userId: u.userId, amount: 900, currency: "EUR", status: "succeeded" as const, at: "2027-02-22T00:00:00Z" }));
    const { charge, credits } = lateJoinAfterStart(plan, crew, m("d", "standard", { from: "2027-03-16" }), paid);
    // Before: 3000 ÷ 3 capped at 900 each. After: weights 30 · 30 · 30 · 15 → 857 · 857 · 857 · 429.
    assert.equal(charge, 429);
    assert.deepEqual(credits.map((c) => c.amount), [43, 43, 43]);
  });
  it("leaving within 48 h is free, later the deposit stays and lowers everyone's rent", () => {
    const leaver = m("x", "standard", { acceptedAt: "2027-01-10T10:00:00Z" });
    assert.equal(withdrawalOf(plan, leaver, "2027-01-11T10:00:00Z"), "fullRefund");
    assert.equal(withdrawalOf(plan, leaver, "2027-01-12T11:00:00Z"), "forfeit");
    const crew = [m("a", "standard"), m("b", "standard"), m("c", "standard"), { ...leaver, status: "withdrawn" as const }];
    const { rent } = finalShares(plan, crew, ledgerWithDeposits([leaver]));
    assert.equal(rent, 3000 - 150);
  });
});

describe("HouseMoney – the flow with the mock engine", () => {
  const run = async () => {
    const money = new HouseMoney(plan, new MockPaymentProvider());
    for (const [id, tier] of [["a", "best"], ["b", "standard"], ["c", "standard"], ["d", "cozy"]] as const) await money.accept({ userId: id, tier, ...whole }, "2027-01-10T10:00:00Z");
    return money;
  };
  it("goes planning → … → ended and releases everything to the host", async () => {
    const money = await run();
    assert.equal(money.state.status, "crew_joining");
    assert.equal((await money.bookPlace("booking.pdf", "2027-01-15T10:00:00Z")).ok, true);
    assert.equal(money.state.status, "place_booked");
    // Deposits older than 48 h went to the host already.
    assert.equal(houseBalance(money.state.ledger).released, 173 + 150 + 150 + 128);
    await money.startCheck("2027-02-22T09:00:00Z");
    assert.equal(money.state.status, "start_checked");
    assert.deepEqual(["a", "b", "c", "d"].map((id) => balanceOf(money.state.ledger, id).rent), [863, 750, 750, 637]);
    assert.equal(money.moveIn("2027-03-01T15:00:00Z").ok, true);
    assert.equal((await money.releaseAfterMoveIn("2027-03-01T20:00:00Z")).ok, false); // not 24 h yet
    await money.releaseAfterMoveIn("2027-03-02T16:00:00Z");
    assert.equal(houseBalance(money.state.ledger).held, 0);
    assert.equal(houseBalance(money.state.ledger).released, 3000);
    assert.equal(houseBalance(money.state.ledger).fees, 300);
  });
  it("a declined rest is 'action needed' until paid by link", async () => {
    const provider = new MockPaymentProvider();
    const money = new HouseMoney(plan, provider);
    for (const id of ["a", "b", "c"]) await money.accept({ userId: id, tier: "standard", ...whole }, "2027-01-10T10:00:00Z");
    await money.bookPlace("proof.jpg", "2027-01-15T10:00:00Z");
    provider.failNext("chargeSavedMethod");
    await money.startCheck("2027-02-22T09:00:00Z");
    assert.equal(money.state.members.find((x) => x.userId === "a")?.actionNeeded, true);
    assert.equal((await money.payRest("a", "2027-02-23T09:00:00Z")).ok, true);
    assert.equal(money.state.members.find((x) => x.userId === "a")?.actionNeeded, false);
  });
  it("optional extras: the host fee only for what each guest chose", async () => {
    const money = new HouseMoney({ ...plan, extras: [{ id: "cook", price: 150 }, { id: "laundry", price: 50 }] }, new MockPaymentProvider());
    await money.accept({ userId: "a", tier: "standard", ...whole, addOns: ["cook", "laundry"] }, "2027-01-10T10:00:00Z");
    for (const id of ["b", "c"]) await money.accept({ userId: id, tier: "standard", ...whole }, "2027-01-10T10:00:00Z");
    await money.bookPlace("proof.jpg", "2027-01-15T10:00:00Z");
    await money.startCheck("2027-02-22T09:00:00Z");
    assert.deepEqual(["a", "b", "c"].map((id) => balanceOf(money.state.ledger, id).hostFee), [200, 0, 0]);
    assert.equal(money.state.members.find((x) => x.userId === "a")?.tier, "standard");
    assert.equal(money.state.ledger.filter((e) => e.type === "host_fee").length, 1);
  });
  it("refuses 'Book the place' below the minimum crew", async () => {
    const money = new HouseMoney(plan, new MockPaymentProvider());
    await money.accept({ userId: "a", tier: "standard", ...whole }, "2027-01-10T10:00:00Z");
    assert.deepEqual(await money.bookPlace("proof.jpg", "2027-01-15T10:00:00Z"), { ok: false, reason: "min_crew" });
  });
  it("gives everything back when the host cancels", async () => {
    const money = await run();
    await money.hostCancel("2027-01-11T10:00:00Z");
    for (const id of ["a", "b", "c", "d"]) {
      const b = balanceOf(money.state.ledger, id);
      assert.equal(b.rent + b.fees, 0);
    }
    assert.equal(money.state.status, "ended");
  });
});
