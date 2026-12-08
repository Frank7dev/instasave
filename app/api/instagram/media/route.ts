import { NextRequest, NextResponse } from "next/server";
import { getInstagramConfig, instagramFetch, openSession, refreshIfNeeded, sealSession, SESSION_COOKIE, type InstagramMedia } from "@/lib/instagram";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const config = getInstagramConfig();
  if (!config) return NextResponse.json({ error: "Instagram connection is not configured." }, { status: 503 });
  let session = openSession(request.cookies.get(SESSION_COOKIE)?.value, config.sessionSecret);
  if (!session) return NextResponse.json({ error: "Connect your authorized professional Instagram account first." }, { status: 401 });
  try {
    session = await refreshIfNeeded(session);
    const data = await instagramFetch<{ data?: InstagramMedia[] }>("me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=18", session.accessToken);
    const response = NextResponse.json({ data: (data.data || []).map((item) => ({
      id: item.id, caption: item.caption || "", mediaType: item.media_type,
      thumbnailUrl: item.thumbnail_url || null, permalink: item.permalink || null,
      timestamp: item.timestamp || null,
      downloadable: Boolean(item.media_url) && (item.media_type === "IMAGE" || item.media_type === "VIDEO"),
    })) }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(SESSION_COOKIE, sealSession(session, config.sessionSecret), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: Math.max(60, Math.floor((session.expiresAt - Date.now()) / 1000)) });
    return response;
  } catch {
    return NextResponse.json({ error: "Could not load media from Meta. Check app permissions or reconnect your account." }, { status: 502 });
  }
}
