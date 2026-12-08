import { NextRequest, NextResponse } from "next/server";
import { getInstagramConfig, sealSession, SESSION_COOKIE, STATE_COOKIE, type InstagramSession } from "@/lib/instagram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function home(request: NextRequest, status: string) {
  const url = new URL("/", request.url);
  url.searchParams.set("ig", status);
  const response = NextResponse.redirect(url);
  response.cookies.set(STATE_COOKIE, "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/api/instagram/callback", maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const config = getInstagramConfig();
  if (!config) return home(request, "setup");
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const expectedState = request.cookies.get(STATE_COOKIE)?.value;
  if (params.has("error")) return home(request, "denied");
  if (!code || code.length > 4_096 || !state || state.length > 256 || !expectedState || state !== expectedState) {
    return home(request, "state_error");
  }

  try {
    const form = new URLSearchParams({
      client_id: config.appId,
      client_secret: config.appSecret,
      grant_type: "authorization_code",
      redirect_uri: config.redirectUri,
      code,
    });
    const exchange = await fetch("https://api.instagram.com/oauth/access_token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form,
      cache: "no-store", signal: AbortSignal.timeout(15_000),
    });
    const shortData = await exchange.json() as { access_token?: string; user_id?: number | string; error_message?: string };
    if (!exchange.ok || !shortData.access_token || !shortData.user_id) throw new Error(shortData.error_message || "Instagram authorization failed");

    const longUrl = new URL("https://graph.instagram.com/access_token");
    longUrl.searchParams.set("grant_type", "ig_exchange_token");
    longUrl.searchParams.set("client_secret", config.appSecret);
    longUrl.searchParams.set("access_token", shortData.access_token);
    const longResponse = await fetch(longUrl, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    const longData = await longResponse.json() as { access_token?: string; expires_in?: number; error?: { message?: string } };
    if (!longResponse.ok || !longData.access_token || !longData.expires_in) throw new Error(longData.error?.message || "Could not exchange long-lived token");

    const profileUrl = new URL("https://graph.instagram.com/me");
    profileUrl.searchParams.set("fields", "user_id,username,account_type,media_count");
    profileUrl.searchParams.set("access_token", longData.access_token);
    const profileResponse = await fetch(profileUrl, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    const profile = await profileResponse.json() as { user_id?: string | number; id?: string | number; username?: string; account_type?: string; error?: { message?: string } };
    if (!profileResponse.ok || !profile.username) throw new Error(profile.error?.message || "Could not read Instagram profile");

    const session: InstagramSession = {
      accessToken: longData.access_token,
      userId: String(profile.user_id || profile.id || shortData.user_id),
      username: profile.username,
      accountType: profile.account_type || "Professional",
      expiresAt: Date.now() + longData.expires_in * 1000,
    };
    const response = home(request, "connected");
    response.cookies.set(SESSION_COOKIE, sealSession(session, config.sessionSecret), {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/",
      maxAge: Math.min(longData.expires_in, 60 * 24 * 60 * 60),
    });
    response.cookies.delete(STATE_COOKIE);
    return response;
  } catch {
    return home(request, "failed");
  }
}
