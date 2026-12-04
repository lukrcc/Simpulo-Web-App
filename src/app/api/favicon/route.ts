// The favicon of a custom link on a profile (CLAUDE.md "Profilkopf als dunkle Kapsel"): the server fetches https://{domain}/favicon.ico and
// hands it on – the browser never talks to the other site (no third-party request from the page). Only public hosts (lib/server/publicUrl),
// 4s, at most 100 KB, images only; cached for a day. Nothing usable: 404 – the capsule shows the globe.
// TODO(firebase): the same as a Cloud Function, cached in Storage.
import { NextResponse, type NextRequest } from "next/server";
import { publicUrl } from "@/lib/server/publicUrl";

const TIMEOUT_MS = 4000;
const MAX_BYTES = 100 * 1024;

export async function GET(request: NextRequest) {
  const domain = (request.nextUrl.searchParams.get("domain") ?? "").trim().toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return new NextResponse(null, { status: 404 });
  const url = await publicUrl(`https://${domain}/favicon.ico`);
  if (!url) return new NextResponse(null, { status: 404 });
  try {
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "SimpuloFavicon/1.0" } });
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.startsWith("image/")) return new NextResponse(null, { status: 404 });
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) return new NextResponse(null, { status: 404 });
    return new NextResponse(bytes, { headers: { "content-type": type, "cache-control": "public, max-age=86400" } });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
