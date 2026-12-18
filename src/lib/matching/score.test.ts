// Unit tests of the one matching function (CLAUDE.md "Matching-Logik zentral"): `npm run test:matching` (node:test via tsx).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MATCH_POINTS as P } from "../../config/matching";
import { interestsOf } from "../data/taxonomy";
import { lengthLevelOfNights, lengthLevelOfStep, matchScore, type MatchSide } from "./score";

const base = (x: Partial<MatchSide> = {}): MatchSide => ({ kind: "search", placeIds: [], months: [], lengthLevel: null, people: [], activities: [], ...x });
const canggu = { placeIds: ["canggu"], placeLabels: ["Canggu"] };

describe("matchScore – hard filters", () => {
  it("two empty searches match with no points", () => {
    assert.deepEqual(matchScore(base(), base()), { ok: true, score: 0, reasons: [] });
  });
  it("months must overlap; flexible (empty) fits any", () => {
    assert.equal(matchScore(base({ months: ["2027-02"] }), base({ months: ["2027-03"] })).ok, false);
    assert.equal(matchScore(base({ months: ["2027-02", "2027-03"] }), base({ months: ["2027-03"] })).ok, true);
    assert.equal(matchScore(base({ months: ["2027-02"] }), base()).ok, true);
  });
  it("length: same or neighbouring level only", () => {
    assert.equal(matchScore(base({ lengthLevel: 2 }), base({ lengthLevel: 3 })).ok, true);
    assert.equal(matchScore(base({ lengthLevel: 0 }), base({ lengthLevel: 2 })).ok, false);
    assert.equal(matchScore(base({ lengthLevel: 0 }), base({ lengthLevel: null })).ok, true);
  });
  it("place: shared, or one side anywhere", () => {
    assert.equal(matchScore(base(canggu), base({ placeIds: ["lisbon"] })).ok, false);
    assert.equal(matchScore(base(canggu), base()).ok, true);
  });
  it("budgets must overlap; an open max reaches up; touching edges count", () => {
    assert.equal(matchScore(base({ budget: { min: 300, max: 600 } }), base({ budget: { min: 700, max: 900 } })).ok, false);
    assert.equal(matchScore(base({ budget: { min: 300, max: 600 } }), base({ budget: { min: 600, max: 900 } })).ok, true);
    assert.equal(matchScore(base({ budget: { min: 1500, max: null } }), base({ budget: { min: 300, max: 2000 } })).ok, true);
  });
  it("one shared language – codes and names alike", () => {
    assert.equal(matchScore(base({ languages: ["German"] }), base({ kind: "house", languages: ["en"] })).ok, false);
    assert.equal(matchScore(base({ languages: ["English", "German"] }), base({ kind: "house", languages: ["de"] })).ok, true);
    assert.equal(matchScore(base({ languages: ["German"] }), base({ languages: [] })).ok, true);
  });
  it("women only: a women-only search meets only a women-only House or a woman", () => {
    assert.equal(matchScore(base({ womenOnly: true, gender: "woman" }), base({ kind: "house" })).ok, false);
    assert.equal(matchScore(base({ womenOnly: true, gender: "woman" }), base({ kind: "house", womenOnly: true })).ok, true);
    assert.equal(matchScore(base({ womenOnly: true, gender: "woman" }), base({ gender: "man" })).ok, false);
    assert.equal(matchScore(base({ gender: "man" }), base({ kind: "house", womenOnly: true })).ok, false);
    assert.equal(matchScore(base({ gender: null }), base({ kind: "house", womenOnly: true })).ok, false);
  });
});

describe("matchScore – points", () => {
  it("each shared category +30, 'open' doesn't count as a category", () => {
    const r = matchScore(base({ people: ["founders", "creators", "open"] }), base({ people: ["founders", "creators"] }));
    assert.equal(r.score, 2 * P.category + P.openToAll);
  });
  it("'Open to all' on either side +10", () => {
    assert.equal(matchScore(base({ people: ["open"] }), base({ people: ["surf"] })).score, P.openToAll);
  });
  it("vibe: same +15, neighbour +7, opposite 0", () => {
    assert.equal(matchScore(base({ vibe: "own" }), base({ vibe: "own" })).score, P.vibeSame);
    assert.equal(matchScore(base({ vibe: "own" }), base({ vibe: "balanced" })).score, P.vibeNeighbour);
    assert.equal(matchScore(base({ vibe: "own" }), base({ vibe: "together" })).score, 0);
  });
  it("activities and sports +5 each", () => {
    assert.equal(matchScore(base({ activities: ["surf", "food"], sports: ["gym"] }), base({ activities: ["surf", "food"], sports: ["gym"] })).score, 3 * P.activity);
  });
  it("creators: size within one step +15, a shared format +10; far sizes nothing", () => {
    assert.equal(matchScore(base({ creator: { formats: ["irl"], size: "1-10k" } }), base({ creator: { formats: ["irl", "video"], size: "10-100k" } })).score, P.creatorSize + P.creatorFormat);
    assert.equal(matchScore(base({ creator: { formats: [], size: "<1k" } }), base({ creator: { formats: [], size: "100k+" } })).score, 0);
  });
  it("overlapping work hours +10", () => {
    assert.equal(matchScore(base({ workHours: ["morning", "daytime"] }), base({ workHours: ["daytime"] })).score, P.workHours);
  });
});

describe("matchScore – reasons", () => {
  it("strongest first (a shared category outweighs place + month), at most three", () => {
    const r = matchScore(base({ ...canggu, months: ["2027-02"], people: ["founders"], activities: ["surf"], vibe: "own", workHours: ["morning"] }), base({ kind: "house", ...canggu, months: ["2027-01", "2027-02"], people: ["founders"], activities: ["surf"], vibe: "own", workHours: ["morning"] }));
    assert.equal(r.reasons.length, 3);
    assert.equal(r.reasons[0], "Both founders");
    assert.equal(r.reasons[1], "Both in Canggu in Feb");
    assert.equal(r.reasons[2], "Both like their own space");
  });
  it("a failing match has no reasons and no score", () => {
    assert.deepEqual(matchScore(base({ months: ["2027-02"], people: ["founders"] }), base({ months: ["2027-05"], people: ["founders"] })), { ok: false, score: 0, reasons: [] });
  });
});

describe("length levels", () => {
  it("nights and steps land on the same levels", () => {
    assert.equal(lengthLevelOfNights(3), 0);
    assert.equal(lengthLevelOfNights(30), 2);
    assert.equal(lengthLevelOfNights(200), 4);
    assert.equal(lengthLevelOfStep("m1"), 2);
    assert.equal(lengthLevelOfStep(null), null);
  });
});

describe("matchScore – tags (What are you into?)", () => {
  it("a shared tag scores and says why; own words too", () => {
    const r = matchScore(base({ interests: ["surf", "pottery"] }), base({ kind: "house", interests: ["surf", "pottery", "yoga"] }));
    assert.equal(r.ok, true);
    assert.equal(r.score, 10);
    assert.ok(r.reasons.includes("You both surf"));
    assert.ok(r.reasons.includes("You're both into pottery"));
  });
  it("old free words map onto the tags", () => {
    assert.deepEqual(interestsOf(["Surfing", "muay thai", "street food", "Pottery"]), ["surf", "martialArts", "food", "pottery"]);
  });
});
