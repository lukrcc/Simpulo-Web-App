// Unit tests of the crew's room prices (CLAUDE.md "Preise, Zimmer & Los"): `npm run test:rooms`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ROOM_ADJUST_MAX } from "@/config/policies";
import { roomPricesFor, type RoomAdjust } from "./rooms";

/** Every combination of − / = / + for n rooms. */
function* combos(n: number): Generator<RoomAdjust[]> {
  const total = 3 ** n;
  for (let k = 0; k < total; k++) {
    const out: RoomAdjust[] = [];
    let x = k;
    for (let i = 0; i < n; i++) {
      out.push(((x % 3) - 1) as RoomAdjust);
      x = Math.floor(x / 3);
    }
    yield out;
  }
}

describe("roomPricesFor", () => {
  for (const n of [3, 4, 5, 6, 7, 8]) {
    for (const total of [1999, 2400, 3001, 8_200_000]) {
      it(`sum stays exact and within the limit – ${n} rooms, total ${total}`, () => {
        const base = total / n;
        for (const adjust of combos(n)) {
          const prices = roomPricesFor(total, adjust);
          assert.equal(prices.length, n);
          assert.equal(prices.reduce((a, b) => a + b, 0), total);
          for (const p of prices) {
            assert.ok(Number.isInteger(p));
            // ±1 for the whole-unit rounding.
            assert.ok(p >= Math.floor(base * (1 - ROOM_ADJUST_MAX)) - 1, `${p} under the limit (${adjust.join()})`);
            assert.ok(p <= Math.ceil(base * (1 + ROOM_ADJUST_MAX)) + 1, `${p} over the limit (${adjust.join()})`);
          }
        }
      });
    }
  }

  it("all equal = an even split", () => {
    assert.deepEqual(roomPricesFor(2400, [0, 0, 0, 0]), [600, 600, 600, 600]);
  });

  it("a better room pays more, a smaller one less", () => {
    const [better, , smaller] = roomPricesFor(3000, [1, 0, -1]);
    assert.ok(better > 1000 && smaller < 1000);
  });

  it("the limit holds even when one room is better and all others smaller", () => {
    const prices = roomPricesFor(3000, [1, -1, -1]);
    assert.ok(prices[0] <= 1000 * (1 + ROOM_ADJUST_MAX) + 1);
  });
});
