import { NextRequest, NextResponse } from "next/server";
import { getInstagramConfig, instagramFetch, isAllowedInstagramCdn, MAX_DOWNLOAD_BYTES, openSession, refreshIfNeeded, sealSession, SESSION_COOKIE, type InstagramMedia } from "@/lib/instagram";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Follow only a small number of HTTPS redirects, validating every hop before
// making the next request. This prevents an allowlisted CDN URL from redirecting
// the server to an arbitrary host (SSRF).
async function fetchTrustedMedia(initialUrl: string) {
  let current = new URL(initialUrl);
  for (let hop = 0; hop < 4; hop += 1) {
    if (!isAllowedInstagramCdn(current.toString())) throw new Error("Untrusted media redirect host");
    const response = await fetch(current, {
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("location");
    if (!location) throw new Error("Missing media redirect location");
    current = new URL(location, current);
  }
  throw new Error("Too many media redirects");
}

export async function GET(request: NextRequest) {
  const config = getInstagramConfig();
  if (!config) return NextResponse.json({ error: "Instagram connection is not configured." }, { status: 503 });
  const id = request.nextUrl.searchParams.get("id") || "";
  if (!/^\d{1,40}$/.test(id)) return NextResponse.json({ error: "Invalid media ID." }, { status: 400 });
  let session = openSession(request.cookies.get(SESSION_COOKIE)?.value, config.sessionSecret);
  if (!session) return NextResponse.json({ error: "Connect your authorized professional Instagram account first." }, { status: 401 });

  try {
    session = await refreshIfNeeded(session);
    const media = await instagramFetch<InstagramMedia>(`${encodeURIComponent(id)}?fields=id,media_type,media_url,thumbnail_url`, session.accessToken);
    if (!media.media_url || !["IMAGE", "VIDEO"].includes(media.media_type)) {
      return NextResponse.json({ error: "This item does not expose a downloadable media file through the official API." }, { status: 422 });
    }
    if (!isAllowedInstagramCdn(media.media_url)) return NextResponse.json({ error: "The media host was not trusted." }, { status: 502 });
    const upstream = await fetchTrustedMedia(media.media_url);
    if (!upstream.ok || !upstream.body) return NextResponse.json({ error: "Could not retrieve the authorized media file." }, { status: 502 });
    const contentType = (upstream.headers.get("content-type") || "").split(";")[0].toLowerCase();
    if (!/^(?:image\/(?:jpeg|png|webp|heic)|video\/(?:mp4|quicktime|x-m4v))$/.test(contentType)) return NextResponse.json({ error: "Unsupported media format." }, { status: 415 });
    const rawDeclaredSize = upstream.headers.get("content-length");
    const declaredSize = rawDeclaredSize === null ? 0 : Number(rawDeclaredSize);
    if (rawDeclaredSize !== null && (!Number.isSafeInteger(declaredSize) || declaredSize < 0)) {
      return NextResponse.json({ error: "The media server returned an invalid file size." }, { status: 502 });
    }
    if (declaredSize > MAX_DOWNLOAD_BYTES) return NextResponse.json({ error: "The media file exceeds the 150 MB limit." }, { status: 413 });

    let transferred = 0;
    const limitedBody = upstream.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        transferred += chunk.byteLength;
        if (transferred > MAX_DOWNLOAD_BYTES) throw new Error("Media size limit exceeded");
        controller.enqueue(chunk);
      },
    }));
    const extension = contentType.includes("png") ? "png" : contentType.includes("webp") ? "webp" : contentType.includes("heic") ? "heic" : contentType === "video/quicktime" ? "mov" : contentType === "video/x-m4v" ? "m4v" : contentType.startsWith("video/") ? "mp4" : "jpg";
    const response = new NextResponse(limitedBody, { headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="instasave-${id}.${extension}"; filename*=UTF-8''instasave-${id}.${extension}`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    } });
    response.cookies.set(SESSION_COOKIE, sealSession(session, config.sessionSecret), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: Math.max(60, Math.floor((session.expiresAt - Date.now()) / 1000)) });
    return response;
  } catch {
    return NextResponse.json({ error: "Download failed. Reconnect your account and try again." }, { status: 502 });
  }
}
