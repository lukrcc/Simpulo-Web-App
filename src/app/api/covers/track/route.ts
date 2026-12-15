// A cover picked (CLAUDE.md "Cover-Bilder"): report the download to Unsplash, as their guidelines ask – POST { id }; the server calls the
// photo's download_location with the key. Fallbacks and uploads: nothing to report.
import { NextResponse, type NextRequest } from "next/server";
import { trackUnsplash } from "@/lib/server/unsplash";

export async function POST(request: NextRequest) {
  let id = "";
  try {
    id = String(((await request.json()) as { id?: unknown }).id ?? "");
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) return NextResponse.json({ ok: false }, { status: 400 });
  return NextResponse.json({ ok: await trackUnsplash(id) });
}
