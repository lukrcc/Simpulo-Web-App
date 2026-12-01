// Demo images of the area photo library (dev and demo only): eight per launch place, from the local mock photos of Houses in that area and
// the destination pictures. Marked as demo – no real licence or photographer is claimed.
import type { LibraryImage } from "@/lib/imageLibrary";

const img = (id: string, place: string, src: string, lifestyles: LibraryImage["lifestyles"]): LibraryImage => ({ id, src, place, lifestyles, license: "own", photographer: "Demo", demo: true, addedAt: "2026-11-20" });
const set = (place: string, srcs: readonly [string, LibraryImage["lifestyles"]][]) => srcs.map(([src, life], i) => img(`lib-${place.toLowerCase().replace(/\s+/g, "-")}-${i + 1}`, place, src, life));

export const MOCK_IMAGE_LIBRARY: LibraryImage[] = [
  ...set("Canggu", [
    ["/destinations/canggu.jpg", ["social", "active"]],
    ["/mock/houses/s1/1.webp", ["active"]],
    ["/mock/houses/s1/2.webp", ["active", "calm"]],
    ["/mock/houses/s10/1.webp", ["focus"]],
    ["/mock/houses/s10/3.webp", ["build"]],
    ["/mock/houses/s11/2.webp", ["social"]],
    ["/mock/houses/s25/1.webp", ["build", "focus"]],
    ["/mock/houses/s25/3.webp", ["calm"]],
  ]),
  ...set("Ubud", [
    ["/mock/houses/s30/1.webp", ["calm"]],
    ["/mock/houses/s30/2.webp", ["calm", "focus"]],
    ["/mock/houses/s30/3.webp", ["calm"]],
    ["/mock/houses/x39/1.webp", ["focus"]],
    ["/mock/houses/x39/2.webp", ["calm"]],
    ["/mock/houses/x39/3.webp", ["social"]],
    ["/mock/houses/x39/4.webp", ["build"]],
    ["/mock/houses/s18/1.webp", ["active"]],
  ]),
  ...set("Uluwatu", [
    ["/mock/houses/s2/1.webp", ["active"]],
    ["/mock/houses/s2/2.webp", ["active", "social"]],
    ["/mock/houses/s2/3.webp", ["active"]],
    ["/mock/houses/s23/2.webp", ["calm"]],
    ["/mock/houses/s23/3.webp", ["social"]],
    ["/mock/houses/s18/2.webp", ["focus"]],
    ["/mock/houses/s18/3.webp", ["build"]],
    ["/mock/houses/s23/1.webp", ["active"]],
  ]),
  ...set("Bangkok", [
    ["/mock/houses/s6/1.webp", ["build"]],
    ["/mock/houses/s6/2.webp", ["focus"]],
    ["/mock/houses/s6/3.webp", ["social"]],
    ["/mock/houses/s16/1.webp", ["active"]],
    ["/mock/houses/s16/2.webp", ["social"]],
    ["/mock/houses/s16/3.webp", ["focus"]],
    ["/mock/houses/s22/1.webp", ["build"]],
    ["/mock/houses/s22/2.webp", ["calm"]],
  ]),
  ...set("Chiang Mai", [
    ["/destinations/chiang-mai.jpg", ["calm", "focus"]],
    ["/mock/houses/s5/1.webp", ["focus"]],
    ["/mock/houses/s5/2.webp", ["calm"]],
    ["/mock/houses/s5/3.webp", ["social"]],
    ["/mock/houses/s26/1.webp", ["build"]],
    ["/mock/houses/s26/2.webp", ["active"]],
    ["/mock/houses/s26/3.webp", ["focus"]],
    ["/mock/houses/s22/3.webp", ["calm"]],
  ]),
];
