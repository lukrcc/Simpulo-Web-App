// Tests for the end card's number (CLAUDE.md "Explore – Endkarte der Reihen"): npm run test:shelves
import { test } from "node:test";
import assert from "node:assert/strict";
import { remainingCount, shownInRow, SHELF_MAX } from "@/lib/data/exploreShelves";
import type { Stay } from "@/lib/types";

const stay = (id: string, idea = false) => ({ id, isExample: idea }) as unknown as Stay;
const houses = (n: number, p = "h") => Array.from({ length: n }, (_, i) => stay(`${p}${i}`));
const ideas = (n: number) => Array.from({ length: n }, (_, i) => stay(`i${i}`, true));

const endNumber = (rowStays: Stay[], all: Stay[], formats = 0) => {
  const shown = shownInRow(rowStays, formats);
  return remainingCount({ all, formats, shownIds: new Set([...shown.own, ...shown.ideas].map((s) => s.id)), shownFormats: shown.formats });
};

test("Houses + ideas left = everything minus the cards in the row", () => {
  const row = [...houses(20), ...ideas(10)];
  assert.equal(endNumber(row, row).count, 30 - SHELF_MAX);
});

test("ideas the row leaves out still count", () => {
  const own = houses(5);
  const all = [...own, ...ideas(7)];
  const r = endNumber(own, all);
  assert.equal(r.count, 7);
  assert.ok(r.left.every((s) => s.isExample));
});

test("formats count as shown cards", () => {
  const row = [...houses(SHELF_MAX - 2), ...ideas(5)];
  assert.equal(endNumber(row, row, 4).count, 5 + 2);
});

test("nothing left → 0 (no end card, the row stays)", () => {
  const row = houses(3);
  assert.equal(endNumber(row, row).count, 0);
});

test("pure: the input is not changed", () => {
  const row = [...ideas(3), ...houses(4)];
  const before = row.map((s) => s.id).join();
  endNumber(row, row);
  assert.equal(row.map((s) => s.id).join(), before);
});

test("end previews: 3 at most, each image once, keyed by id", async () => {
  const { endPreviews } = await import("@/lib/data/exploreShelves");
  const items = [{ id: "a", src: "/x.jpg" }, { id: "b", src: "/x.jpg" }, { id: "c", src: undefined }, { id: "d", src: "/y.jpg" }, { id: "e", src: "/z.jpg" }, { id: "f", src: "/w.jpg" }];
  const out = endPreviews(items, (i) => i.src);
  assert.deepEqual(out, [{ id: "a", src: "/x.jpg" }, { id: "d", src: "/y.jpg" }, { id: "e", src: "/z.jpg" }]);
  assert.equal(new Set(out.map((p) => p.src)).size, out.length);
  assert.equal(new Set(out.map((p) => p.id)).size, out.length);
});
