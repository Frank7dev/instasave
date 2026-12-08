import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getInstagramConfig, STATE_COOKIE } from "@/lib/instagram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const config = getInstagramConfig();
  if (!config) return NextResponse.redirect(new URL("/?ig=setup", request.url));

  const state = randomBytes(32).toString("hex");
  const authorize = new URL("https://www.instagram.com/oauth/authorize");
  authorize.searchParams.set("client_id", config.appId);
  authorize.searchParams.set("redirect_uri", config.redirectUri);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("enable_fb_login", "0");
  authorize.searchParams.set("scope", "instagram_business_basic");
  authorize.searchParams.set("state", state);

  const response = NextResponse.redirect(authorize);
  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/instagram/callback",
    maxAge: 10 * 60,
  });
  return response;
}
