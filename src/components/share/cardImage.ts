// The share cards' pictures (CLAUDE.md "Teilen aus der App"), drawn on a canvas in the browser: a story (1080×1920) and a link preview
// (1200×630). Simpulo's look: the photo or the faces in front, a dark ground, white text, "simpulo." small at the foot – no orange but the
// wordmark's dot. One renderer for every card (house · going · crew · recap · friend).
import { COLORS } from "@/lib/colors";
import { drawCover, drawWordmark, loadImage, wrap } from "./storyImage";

export type CardFormat = "story" | "preview";
export const CARD_SIZE: Record<CardFormat, { w: number; h: number }> = { story: { w: 1080, h: 1920 }, preview: { w: 1200, h: 630 } };

export interface CardContent {
  /** A photo filling the card (a House's cover, an approved group photo) – same origin or CORS, else left out */
  photoUrl?: string;
  /** Faces in front (round, white ring) – only the ones the people's privacy allows */
  avatars?: string[];
  kicker?: string;
  title: string;
  lines?: string[];
  /** Big figures, year-in-review style ("14 · days") */
  stats?: { value: string; label: string }[];
}

export async function renderShareCard(content: CardContent, format: CardFormat): Promise<Blob> {
  const { w, h } = CARD_SIZE[format];
  const story = format === "story";
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  const font = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  const side = story ? 88 : 64;
  const white = COLORS.surface;

  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(0, 0, w, h);
  const photo = content.photoUrl ? await loadImage(content.photoUrl) : null;
  if (photo) {
    drawCover(ctx, photo, 0, 0, w, h);
    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, "rgba(0,0,0,0.15)");
    shade.addColorStop(0.45, "rgba(0,0,0,0.25)");
    shade.addColorStop(1, "rgba(0,0,0,0.88)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
  }

  // The wordmark, small at the foot.
  ctx.textBaseline = "alphabetic";
  const footY = h - (story ? 110 : 44);
  drawWordmark(ctx, side, footY, story ? 44 : 30, font, white);

  // From the foot up: stats, lines, title, kicker, faces.
  let y = footY - (story ? 110 : 56);
  const maxW = w - side * 2;
  if (content.stats?.length) {
    const colW = maxW / content.stats.length;
    content.stats.forEach((s, i) => {
      const x = side + colW * i;
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = `500 ${story ? 36 : 24}px ${font}`;
      ctx.fillText(s.label, x, y);
      ctx.fillStyle = white;
      ctx.font = `800 ${story ? 120 : 64}px ${font}`;
      ctx.fillText(s.value, x, y - (story ? 52 : 32));
    });
    y -= story ? 240 : 120;
  }
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = `500 ${story ? 42 : 28}px ${font}`;
  for (const line of (content.lines ?? []).flatMap((l) => wrap(ctx, l, maxW, 2)).toReversed()) {
    ctx.fillText(line, side, y);
    y -= story ? 58 : 38;
  }
  ctx.fillStyle = white;
  const titleSize = story ? 96 : 56;
  ctx.font = `800 ${titleSize}px ${font}`;
  y -= story ? 24 : 12;
  for (const line of wrap(ctx, content.title, maxW, 3).toReversed()) {
    ctx.fillText(line, side, y);
    y -= titleSize * 1.12;
  }
  if (content.kicker) {
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = `600 ${story ? 40 : 26}px ${font}`;
    ctx.fillText(content.kicker, side, y);
    y -= story ? 60 : 36;
  }

  // The faces: a row in front, above the text (story) or on the right (preview).
  const faces = (await Promise.all((content.avatars ?? []).slice(0, 6).map((src) => loadImage(src)))).filter((f): f is HTMLImageElement => Boolean(f));
  if (faces.length > 0) {
    const size = story ? 150 : 104;
    const gap = story ? -24 : -18;
    const rowW = faces.length * size + (faces.length - 1) * gap;
    const left = story ? side : w - side - rowW;
    const top = story ? Math.max(side + 120, y - size - 40) : side;
    faces.forEach((img, i) => {
      const x = left + i * (size + gap);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + size / 2, top + size / 2, size / 2, 0, Math.PI * 2);
      ctx.clip();
      drawCover(ctx, img, x, top, size, size);
      ctx.restore();
      ctx.strokeStyle = white;
      ctx.lineWidth = story ? 6 : 4;
      ctx.beginPath();
      ctx.arc(x + size / 2, top + size / 2, size / 2, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Export failed"))), "image/png"));
}
