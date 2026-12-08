export type InstagramKind = "post" | "story" | "highlight";

const ALLOWED_HOSTS = new Set(["instagram.com", "www.instagram.com"]);
const SHORTCODE = /^[A-Za-z0-9_-]{3,80}$/;
const USERNAME = /^[A-Za-z0-9._]{1,30}$/;
const STORY_ID = /^\d{3,40}$/;

/** Parse and canonicalize supported Instagram share URLs without fetching them. */
export function parseInstagramUrl(value: unknown): { url: URL; kind: InstagramKind } | null {
  if (typeof value !== "string" || value.length > 2_048) return null;

  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.hostname.toLowerCase())) return null;
  if (url.username || url.password || url.port) return null;

  const parts = url.pathname.split("/").filter(Boolean);
  const route = parts[0]?.toLowerCase();

  if ((route === "p" || route === "reel" || route === "tv") && parts.length === 2 && SHORTCODE.test(parts[1])) {
    return { url, kind: "post" };
  }

  if (route === "stories" && parts.length === 3 && parts[1].toLowerCase() === "highlights" && STORY_ID.test(parts[2])) {
    return { url, kind: "highlight" };
  }

  if (route === "stories" && parts.length === 3 && USERNAME.test(parts[1]) && STORY_ID.test(parts[2])) {
    return { url, kind: "story" };
  }

  if (route === "s" && parts.length === 2 && SHORTCODE.test(parts[1])) {
    return { url, kind: "highlight" };
  }

  return null;
}
