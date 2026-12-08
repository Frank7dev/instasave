import { NextRequest, NextResponse } from "next/server";
import { getInstagramConfig, openSession, SESSION_COOKIE } from "@/lib/instagram";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const config = getInstagramConfig();
  if (!config) return NextResponse.json({ configured: false, connected: false }, { headers: { "Cache-Control": "no-store" } });
  const session = openSession(request.cookies.get(SESSION_COOKIE)?.value, config.sessionSecret);
  return NextResponse.json({ configured: true, connected: !!session, profile: session ? { username: session.username, accountType: session.accountType, expiresAt: session.expiresAt } : null }, { headers: { "Cache-Control": "no-store" } });
}
