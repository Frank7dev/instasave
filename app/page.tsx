 "use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, Instagram, Image as ImageIcon, Clapperboard, CirclePlay, ShieldCheck, Moon, Sun, Link2, Sparkles, History, AlertCircle, LogIn, LogOut, RefreshCw, Video } from "lucide-react";

type Kind = "post" | "story" | "highlight";
type Lang = "fa" | "en";
type Result = { status: "info" | "error"; message: string };
type IGMedia = { id: string; caption: string; mediaType: string; permalink: string | null; timestamp: string | null; downloadable: boolean };
type IGSession = { configured: boolean; connected: boolean; profile: { username: string; accountType: string; expiresAt: number } | null };

const copy = {
  fa: {
    tagline: "ابزار هوشمند ذخیره محتوا", headline1: "محتوای موردعلاقه‌ات،", headline2: "همیشه در دسترس.",
    sub: "لینک محتوای اینستاگرام را وارد کن و برای دریافت یا ذخیره آن اقدام کن؛ فقط برای محتواهایی که عمومی هستند یا اجازه دسترسی‌شان را داری.",
    choose: "چه چیزی می‌خواهی ذخیره کنی؟", post: "پست", story: "استوری", highlight: "هایلایت",
    postDetail: "عکس و ویدئو از پست‌های عمومی یا محتوای مجاز", storyDetail: "استوری‌هایی که دسترسی مجاز به آن‌ها دارید", highlightDetail: "هایلایت‌های قابل دسترس با مجوز صاحب محتوا",
    link: "لینک اینستاگرام", placeholder: "https://www.instagram.com/p/...", clear: "پاک‌کردن", submit: "بررسی لینک", checking: "در حال بررسی...",
    fine: "لینک‌های عمومی فعلاً اعتبارسنجی می‌شوند؛ برای دریافت رسانه‌های حساب حرفه‌ای خودت از اتصال رسمی Meta استفاده کن.",
    privacy: "حریم خصوصی", terms: "شرایط استفاده", copyright: "حق نشر",
    secure: "استفاده مسئولانه", privacyTitle: "حریم خصوصی", privacyDesc: "بدون درخواست رمز عبور اینستاگرام",
    fastTitle: "ساده و سریع", fastDesc: "رابط کاربری سبک و سازگار با موبایل", pwaTitle: "آماده برای PWA", pwaDesc: "قابل افزودن به صفحه اصلی آیفون",
    footer: "ساخته‌شده با تمرکز بر سادگی ✦", invalid: "لطفاً یک لینک معتبر از instagram.com وارد کنید.", connectTitle: "اتصال امن حساب حرفه‌ای", connectDesc: "با مجوز رسمی Meta، محتوای منتشرشده در حساب حرفه‌ای خودت را ببین و دریافت کن.", connect: "اتصال حساب اینستاگرام", connected: "حساب متصل است", loadMedia: "نمایش رسانه‌های من", loadingMedia: "در حال دریافت رسانه‌ها...", disconnect: "قطع اتصال از این دستگاه", noMedia: "رسانه‌ای برای نمایش پیدا نشد.", ownOnly: "این بخش فقط رسانه‌های حساب حرفه‌ای متصل‌شده را نشان می‌دهد؛ نه پست‌های خصوصی دیگران.", setupNeeded: "اتصال رسمی هنوز پیکربندی نشده است. راهنمای README را برای ساخت Meta App و تنظیم متغیرهای محیطی ببین.", connectFailed: "اتصال انجام نشد. تنظیمات Meta یا مجوز حساب را بررسی کن.", download: "دریافت فایل", mediaError: "دریافت رسانه‌ها ناموفق بود. دوباره حساب را متصل کن.",
  },
  en: {
    tagline: "A smarter way to save content", headline1: "Your favorite content,", headline2: "within reach.",
    sub: "Paste an Instagram link to check whether content can be accessed. Only use content that is public or that you have permission to save.",
    choose: "What would you like to save?", post: "Post", story: "Story", highlight: "Highlight",
    postDetail: "Photos and videos from public or authorized posts", storyDetail: "Stories you are authorized to access", highlightDetail: "Highlights accessible with the owner's permission",
    link: "Instagram link", placeholder: "https://www.instagram.com/p/...", clear: "Clear", submit: "Check link", checking: "Checking...",
    fine: "Public links are validated for now. Use the official Meta connection to download media from your own professional account.",
    privacy: "Privacy", terms: "Terms", copyright: "Copyright",
    secure: "Responsible use", privacyTitle: "Privacy first", privacyDesc: "We never ask for your Instagram password",
    fastTitle: "Simple and fast", fastDesc: "Lightweight, mobile-friendly interface", pwaTitle: "PWA ready", pwaDesc: "Add it to your iPhone home screen",
    footer: "Built with simplicity in mind ✦", invalid: "Please enter a valid instagram.com link.", connectTitle: "Connect a professional account", connectDesc: "Use Meta authorization to view and download media published on your own professional account.", connect: "Connect Instagram account", connected: "Account connected", loadMedia: "Show my media", loadingMedia: "Loading your media...", disconnect: "Disconnect on this device", noMedia: "No media found.", ownOnly: "This area only shows media from the connected professional account, not other people's private posts.", setupNeeded: "Official connection is not configured yet. See README for Meta App setup and environment variables.", connectFailed: "Connection failed. Check your Meta app settings and account permissions.", download: "Download file", mediaError: "Could not load media. Reconnect your account and try again.",
  },
};

const types: { id: Kind; key: "post" | "story" | "highlight"; detail: "postDetail" | "storyDetail" | "highlightDetail"; icon: typeof ImageIcon }[] = [
  { id: "post", key: "post", detail: "postDetail", icon: ImageIcon },
  { id: "story", key: "story", detail: "storyDetail", icon: Clapperboard },
  { id: "highlight", key: "highlight", detail: "highlightDetail", icon: CirclePlay },
];

export default function Home() {
  const [kind, setKind] = useState<Kind>("post");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [dark, setDark] = useState(true);
  const [lang, setLang] = useState<Lang>("en");
  const [igSession, setIgSession] = useState<IGSession | null>(null);
  const [igMedia, setIgMedia] = useState<IGMedia[]>([]);
  const [igBusy, setIgBusy] = useState(false);
  const [igMessage, setIgMessage] = useState("");
  const t = copy[lang];

  const loadMyMedia = useCallback(async () => {
    setIgBusy(true);
    setIgMessage("");
    try {
      const response = await fetch("/api/instagram/media", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load media");
      setIgMedia(data.data || []);
    } catch {
      let preferredLang: Lang = "en";
      try { if (localStorage.getItem("instasave-lang") === "fa") preferredLang = "fa"; } catch { /* Storage may be unavailable. */ }
      setIgMessage(copy[preferredLang].mediaError);
    } finally { setIgBusy(false); }
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    try {
      const savedLang = localStorage.getItem("instasave-lang");
      if (savedLang === "fa" || savedLang === "en") setLang(savedLang);
      const savedTheme = localStorage.getItem("instasave-theme");
      if (savedTheme === "light" || savedTheme === "dark") setDark(savedTheme === "dark");
    } catch { /* Storage may be unavailable in private browsing. */ }
    fetch("/api/instagram/session", { cache: "no-store" }).then(r => r.json()).then((data: IGSession) => {
      setIgSession(data);
      if (data.connected) void loadMyMedia();
    }).catch(() => setIgSession({ configured: false, connected: false, profile: null }));
    const status = new URLSearchParams(window.location.search).get("ig");
    let preferredLang: Lang = "en";
    try { if (localStorage.getItem("instasave-lang") === "fa") preferredLang = "fa"; } catch { /* Storage may be unavailable. */ }
    if (status === "setup") setIgMessage(copy[preferredLang].setupNeeded);
    else if (status === "failed" || status === "denied" || status === "state_error") setIgMessage(copy[preferredLang].connectFailed);
    if (status) window.history.replaceState({}, "", window.location.pathname);
  }, [loadMyMedia]);

  async function disconnectInstagram() {
    await fetch("/api/instagram/logout", { method: "POST" });
    setIgSession(prev => prev ? { ...prev, connected: false, profile: null } : prev);
    setIgMedia([]);
    setIgMessage("");
  }

  function chooseLang(value: Lang) {
    setLang(value);
    try { localStorage.setItem("instasave-lang", value); } catch { /* Ignore unavailable storage. */ }
  }

  async function submit() {
    setResult(null);
    const trimmed = url.trim();
    if (trimmed.length > 2048 || !/^https:\/\/(www\.)?instagram\.com\//i.test(trimmed)) {
      setResult({ status: "error", message: t.invalid });
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/resolve", {
        method: "POST", headers: { "Content-Type": "application/json", "Accept-Language": lang },
        body: JSON.stringify({ url: trimmed, kind }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed.");
      setResult({ status: "info", message: data.message || "Link validated. An authorized provider is not configured yet." });
    } catch (e) {
      setResult({ status: "error", message: e instanceof Error ? e.message : "Unexpected error." });
    } finally { setBusy(false); }
  }

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  }, [lang]);

  return (
    <main className={dark ? "shell dark" : "shell light"} dir={lang === "fa" ? "rtl" : "ltr"}>
      <div className="glow glowOne" /><div className="glow glowTwo" />
      <header className="topbar">
        <a className="brand" href="/" aria-label="InstaSave home"><span className="brandMark"><Instagram size={21}/></span><span>Insta<span className="gradientText">Save</span></span></a>
        <div className="topActions">
          <span className="secure"><ShieldCheck size={14}/>{t.secure}</span>
          <select aria-label="Language" className="langSelect" value={lang} onChange={e => chooseLang(e.target.value as Lang)}><option value="en">EN</option><option value="fa">FA</option></select>
          <button className="iconBtn" type="button" aria-label="Toggle theme" onClick={() => { const next = !dark; setDark(next); try { localStorage.setItem("instasave-theme", next ? "dark" : "light"); } catch { /* Ignore unavailable storage. */ } }}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
        </div>
      </header>

      <section className="hero">
        <div className="eyebrow"><Sparkles size={14}/>{t.tagline}</div>
        <h1>{t.headline1}<br/><span className="gradientText">{t.headline2}</span></h1>
        <p className="subhead">{t.sub}</p>
      </section>

      <section className="workspace">
        <div className="sectionLabel">{t.choose}</div>
        <div className="typeGrid">
          {types.map(item => { const Icon = item.icon; return <button type="button" key={item.id} aria-pressed={kind === item.id} onClick={() => {setKind(item.id); setResult(null);}} className={`typeCard ${kind === item.id ? "selected" : ""}`}>
            <span className="typeIcon"><Icon size={20}/></span><span className="typeName">{t[item.key]}</span><span className="typeDetail">{t[item.detail]}</span>
          </button>; })}
        </div>
        <div className="inputPanel">
          <label htmlFor="insta-url">{t.link}</label>
          <div className="urlField"><Link2 size={18}/><input id="insta-url" type="url" inputMode="url" autoComplete="url" maxLength={2048} value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => e.key === "Enter" && submit()} placeholder={t.placeholder} dir="ltr"/><button onClick={() => {setUrl(""); setResult(null);}} className="clearBtn" type="button">{t.clear}</button></div>
          <button className="submitBtn" type="button" onClick={submit} disabled={busy || !url.trim()}><ArrowDownToLine size={18}/>{busy ? t.checking : t.submit}</button>
          {result && <div className={`result ${result.status}`} role="status" aria-live="polite"><AlertCircle size={18}/><span>{result.message}</span></div>}
          <p className="finePrint">{t.fine}</p>
          <div className="privateNotice">
            <ShieldCheck size={18}/>
            <div><b>{lang === "fa" ? "پیج‌های خصوصی" : "Private profiles"}</b>
            <p>{lang === "fa" ? "دانلود محتوای پیج خصوصی صرفاً به‌دلیل فالو بودن از طریق API رسمی ممکن نیست. برنامه رمز یا کوکی ورودت را دریافت نمی‌کند." : "Private consumer posts cannot be downloaded through the official API just because you follow the account. No password or login cookie is collected."}</p></div>
          </div>
          <div className="igConnectPanel">
            <div className="igConnectHead"><div><b>{t.connectTitle}</b><p>{t.connectDesc}</p></div><Instagram size={22}/></div>
            {igSession?.connected && igSession.profile ? <div className="igAccount"><span className="igOnline"/><b>@{igSession.profile.username}</b><small>{igSession.profile.accountType}</small><button type="button" className="clearBtn" onClick={disconnectInstagram}><LogOut size={14}/>{t.disconnect}</button></div> : <a className="igConnectBtn" href="/api/instagram/login"><LogIn size={17}/>{t.connect}</a>}
            {igSession && !igSession.configured && <p className="igHint">{t.setupNeeded}</p>}
            {igMessage && <p className="igHint" role="status">{igMessage}</p>}
            {igSession?.connected && <button className="igLoadBtn" type="button" disabled={igBusy} onClick={loadMyMedia}><RefreshCw size={15}/>{igBusy ? t.loadingMedia : t.loadMedia}</button>}
            {igMedia.length > 0 && <div className="igMediaGrid">{igMedia.map(item => <article className="igMediaCard" key={item.id}><span className="igMediaType">{item.mediaType === "VIDEO" ? <Video size={16}/> : <ImageIcon size={16}/>} {item.mediaType}</span><p>{item.caption || (lang === "fa" ? "بدون توضیحات" : "No caption")}</p>{item.downloadable ? <a href={`/api/instagram/download?id=${encodeURIComponent(item.id)}`} className="igDownload"><ArrowDownToLine size={15}/>{t.download}</a> : <small>{lang === "fa" ? "دانلود از API در دسترس نیست" : "Download unavailable via API"}</small>}</article>)}</div>}
            {igSession?.connected && !igBusy && igMedia.length === 0 && <p className="igHint">{t.noMedia}</p>}
            <p className="igHint">{t.ownOnly}</p>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="feature"><span><ShieldCheck size={19}/></span><div><b>{t.privacyTitle}</b><small>{t.privacyDesc}</small></div></div>
        <div className="feature"><span><History size={19}/></span><div><b>{t.fastTitle}</b><small>{t.fastDesc}</small></div></div>
        <div className="feature"><span><ArrowDownToLine size={19}/></span><div><b>{t.pwaTitle}</b><small>{t.pwaDesc}</small></div></div>
      </section>

      <footer><span>© 2026 InstaSave</span><span className="footerLinks"><a href="/privacy">{t.privacy}</a><a href="/terms">{t.terms}</a><a href="/copyright">{t.copyright}</a></span><span>{t.footer}</span></footer>

    </main>
  );
}