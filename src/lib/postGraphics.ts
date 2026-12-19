// The post graphics (CLAUDE.md "Marketing-Maschine"): ONE template in Simpulo's style – dark, the photo full bleed, white type, no orange but
// the logo's dot. 1080 × 1350 (Instagram portrait, also TikTok / LinkedIn carousels), drawn on a canvas in the browser and exported as PNG.
// The preview in Admin › Marketing › Post drafts (PostSlidePreview) draws the same layout in HTML.
import { COLORS } from "@/lib/colors";
import type { PostSlide } from "@/lib/postDrafts";

export const POST_WIDTH = 1080;
export const POST_HEIGHT = 1350;
const SIDE = 80;
/** The dark ground behind and under the photo. */
export const POST_GROUND = "#141110";

function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= max || !line) line = next;
    else {
      out.push(line);
      line = word;
    }
  }
  if (line) out.push(line);
  return out.slice(0, lines);
}

/** One slide as PNG. */
export async function renderPostSlide(slide: PostSlide): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = POST_WIDTH;
  canvas.height = POST_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  const font = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  ctx.fillStyle = POST_GROUND;
  ctx.fillRect(0, 0, POST_WIDTH, POST_HEIGHT);
  const img = slide.photo ? await load(slide.photo) : null;
  if (img) {
    const scale = Math.max(POST_WIDTH / img.naturalWidth, POST_HEIGHT / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.drawImage(img, (POST_WIDTH - w) / 2, (POST_HEIGHT - h) / 2, w, h);
  }
  const shade = ctx.createLinearGradient(0, 0, 0, POST_HEIGHT);
  shade.addColorStop(0, "rgba(0,0,0,0.35)");
  shade.addColorStop(0.35, "rgba(0,0,0,0.05)");
  shade.addColorStop(0.6, "rgba(0,0,0,0.45)");
  shade.addColorStop(1, "rgba(0,0,0,0.9)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, POST_WIDTH, POST_HEIGHT);
  // The wordmark top left – the only orange is its dot.
  ctx.font = `700 52px ${font}`;
  ctx.fillStyle = COLORS.surface;
  ctx.fillText("simpulo", SIDE, 130);
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(".", SIDE + ctx.measureText("simpulo").width, 130);
  // From the bottom up: the line, then the title.
  let y = POST_HEIGHT - 110;
  if (slide.line) {
    ctx.font = `500 40px ${font}`;
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText(slide.line, SIDE, y, POST_WIDTH - SIDE * 2);
    y -= 76;
  }
  if (slide.title) {
    ctx.font = `800 84px ${font}`;
    ctx.fillStyle = COLORS.surface;
    for (const line of wrap(ctx, slide.title, POST_WIDTH - SIDE * 2, 3).toReversed()) {
      ctx.fillText(line, SIDE, y);
      y -= 96;
    }
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), "image/png"));
}
