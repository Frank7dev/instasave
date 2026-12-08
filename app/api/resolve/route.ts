import { NextRequest, NextResponse } from "next/server";
import { parseInstagramUrl } from "@/lib/url-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;
const VALID_KINDS = new Set(["post", "story", "highlight"]);

function jsonError(message: string, status: number, english = false) {
  const translations: Record<string, string> = {
    "فرمت درخواست معتبر نیست.": "Unsupported request format.",
    "حجم درخواست بیش از حد مجاز است.": "Request body is too large.",
    "درخواست قابل پردازش نیست.": "The request could not be processed.",
    "درخواست قابل پردازش نیست. دوباره تلاش کن.": "The request could not be processed. Please try again.",
    "نوع محتوا معتبر نیست.": "Invalid content type.",
    "لینک معتبر نیست. لینک یک پست، ریلز، استوری یا هایلایت اینستاگرام را وارد کن.": "Invalid link. Enter an Instagram post, reel, story, or highlight URL.",
    "نوع محتوای انتخاب‌شده با ساختار لینک مطابقت ندارد.": "The selected content type does not match the URL.",
    "تعداد درخواست‌ها زیاد است. یک دقیقه دیگر دوباره تلاش کن.": "Too many requests. Please try again in one minute.",
    "لینک معتبر است؛ اما برای این نوع محتوا هنوز ارائه‌دهنده رسمیِ مجاز و پیکربندی‌شده‌ای متصل نیست. هیچ رمز یا کوکی اینستاگرامی دریافت نمی‌شود.": "The link is valid, but no configured, authorized provider is available for this content type yet. No Instagram password or login cookie is collected.",
  };
  return NextResponse.json({ status: "error", error: english ? (translations[message] || message) : message }, { status });
}

// A small per-process guard. For multi-instance production deployments, replace
// this with a shared limiter (e.g. Redis/Upstash) at the hosting edge.
const requests = new Map<string, { count: number; resetAt: number }>();
function isRateLimited(ip: string) {
  const now = Date.now();
  if (requests.size > 5_000) {
    requests.forEach((value, key) => { if (value.resetAt <= now) requests.delete(key); });
  }
  const current = requests.get(ip);
  if (!current || current.resetAt <= now) {
    requests.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  current.count += 1;
  return current.count > 20;
}

export async function POST(request: NextRequest) {
  const english = (request.headers.get("accept-language") || "").toLowerCase().startsWith("en");
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { status: "error", error: english ? "Too many requests. Please try again in one minute." : "تعداد درخواست‌ها زیاد است. یک دقیقه دیگر دوباره تلاش کن." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  const contentType = request.headers.get("content-type") || "";
  if (contentType.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return jsonError("فرمت درخواست معتبر نیست.", 415, english);
  }
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) return jsonError("حجم درخواست بیش از حد مجاز است.", 413, english);

  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return jsonError("حجم درخواست بیش از حد مجاز است.", 413, english);
    }
    const body: unknown = JSON.parse(raw);
    if (!body || typeof body !== "object") return jsonError("درخواست قابل پردازش نیست.", 400, english);
    const data = body as Record<string, unknown>;
    if (typeof data.kind !== "string" || !VALID_KINDS.has(data.kind)) {
      return jsonError("نوع محتوا معتبر نیست.", 400, english);
    }
    const parsed = parseInstagramUrl(data.url);
    if (!parsed) {
      return jsonError("لینک معتبر نیست. لینک یک پست، ریلز، استوری یا هایلایت اینستاگرام را وارد کن.", 400, english);
    }

    if (parsed.kind !== data.kind) {
      return jsonError("نوع محتوای انتخاب‌شده با ساختار لینک مطابقت ندارد.", 400, english);
    }
    parsed.url.search = "";
    parsed.url.hash = "";

    // Deliberately no scraping, login-cookie extraction, or private-content bypass.
    // A provider adapter can be added here only when it has documented authorization
    // for the specific media and account type. Meta's official APIs do not expose
    // arbitrary private consumer posts merely because the viewer follows them.
    return NextResponse.json({
      status: "provider_unavailable",
      kind: parsed.kind,
      canonicalUrl: parsed.url.toString(),
      message: english ? "The link is valid, but no configured, authorized provider is available for this content type yet. No Instagram password or login cookie is collected." : "لینک معتبر است؛ اما برای این نوع محتوا هنوز ارائه‌دهنده رسمیِ مجاز و پیکربندی‌شده‌ای متصل نیست. هیچ رمز یا کوکی اینستاگرامی دریافت نمی‌شود.",
      downloadable: false,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError(english ? "درخواست قابل پردازش نیست. دوباره تلاش کن." : "درخواست قابل پردازش نیست. دوباره تلاش کن.", 400, english);
  }
}
