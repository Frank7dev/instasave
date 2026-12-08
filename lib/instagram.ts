import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const SESSION_COOKIE = "instasave_ig";
export const STATE_COOKIE = "instasave_oauth_state";
const GRAPH_BASE = "https://graph.instagram.com";
const MAX_MEDIA_BYTES = 150 * 1024 * 1024;

export type InstagramSession = {
  accessToken: string;
  userId: string;
  username: string;
  accountType: string;
  expiresAt: number;
};

export type InstagramMedia = {
  id: string;
  caption?: string;
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM" | string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
};

export function getInstagramConfig() {
  const appId = process.env.INSTAGRAM_APP_ID;
  const appSecret = process.env.INSTAGRAM_APP_SECRET;
  const redirectUri = process.env.INSTAGRAM_REDIRECT_URI;
  const sessionSecret = process.env.SESSION_SECRET;
  if (!appId || !appSecret || !redirectUri || !sessionSecret || sessionSecret.length < 32) return null;
  try {
    const callback = new URL(redirectUri);
    const localHttp = callback.protocol === "http:" && ["localhost", "127.0.0.1"].includes(callback.hostname);
    if (callback.protocol !== "https:" && !localHttp) return null;
    if (callback.username || callback.password || callback.search || callback.hash) return null;
    if (!callback.pathname.endsWith("/api/instagram/callback")) return null;
  } catch {
    return null;
  }
  return { appId, appSecret, redirectUri, sessionSecret };
}

function encryptionKey(secret: string) {
  return createHash("sha256").update(secret, "utf8").digest();
}

export function sealSession(session: InstagramSession, secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(session), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, encrypted].map((part) => part.toString("base64url")).join(".");
}

export function openSession(value: string | undefined, secret: string): InstagramSession | null {
  if (!value || value.length > 4096) return null;
  try {
    const [ivPart, tagPart, dataPart] = value.split(".");
    if (!ivPart || !tagPart || !dataPart) return null;
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(secret), Buffer.from(ivPart, "base64url"));
    decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
    const plain = Buffer.concat([decipher.update(Buffer.from(dataPart, "base64url")), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(plain) as InstagramSession;
    if (typeof parsed.accessToken !== "string" || typeof parsed.userId !== "string" || typeof parsed.username !== "string" || typeof parsed.expiresAt !== "number") return null;
    if (parsed.expiresAt <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function instagramFetch<T>(path: string, token: string): Promise<T> {
  const url = new URL(path.replace(/^\//, ""), `${GRAPH_BASE}/`);
  url.searchParams.set("access_token", token);
  const response = await fetch(url, { method: "GET", cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const data = await response.json().catch(() => null) as (T & { error?: { message?: string } }) | null;
  if (!response.ok || !data || data.error) throw new Error(data?.error?.message || "Instagram API request failed");
  return data;
}

export async function refreshIfNeeded(session: InstagramSession): Promise<InstagramSession> {
  if (session.expiresAt - Date.now() > 5 * 24 * 60 * 60 * 1000) return session;
  const url = new URL("https://graph.instagram.com/refresh_access_token");
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", session.accessToken);
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const data = await response.json().catch(() => null) as { access_token?: string; expires_in?: number; error?: { message?: string } } | null;
  if (!response.ok || !data?.access_token || !data.expires_in) throw new Error(data?.error?.message || "Instagram token refresh failed");
  return { ...session, accessToken: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
}

export function isAllowedInstagramCdn(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return host === "cdninstagram.com" || host.endsWith(".cdninstagram.com") || host === "fbcdn.net" || host.endsWith(".fbcdn.net");
  } catch {
    return false;
  }
}

export const MAX_DOWNLOAD_BYTES = MAX_MEDIA_BYTES;
