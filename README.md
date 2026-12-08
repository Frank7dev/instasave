# InstaSave v1.0.0 — FA / EN (Pre-launch test build)

InstaSave is a lightweight Next.js PWA for validating Instagram share links and downloading media returned by the official Instagram API for a professional account that has explicitly authorized the app.

**Important release status:** this is a pre-launch test package, not a production-certified public service. The UI, URL validation and local security tests are included. A live Meta app, HTTPS domain, credentials, deployment, full dependency installation and production build are external prerequisites and have not been completed in this environment. Do not describe the general-link downloader as active: it validates supported links but has no authorized public-media provider connected.

## Included in v1.0.0

- Persian and English UI; no German, ads, analytics, payments, forced registration or external fonts.
- Responsive mobile layout, dark/light theme, PWA manifest and offline fallback.
- Strict Instagram URL parsing for posts, reels, TV, stories and supported highlight URL shapes.
- Optional official Instagram Login integration for a professional Business or Creator account that authorizes the app.
- Lists the connected account's own media returned by Meta's API and streams eligible IMAGE / VIDEO media through a server-side allowlisted CDN proxy.
- AES-256-GCM encrypted, HTTP-only session cookie; OAuth state validation; server-only secrets; no Instagram password or browser-cookie collection.
- Per-hop CDN redirect validation to reduce server-side request forgery risk; content-type and 150 MB streaming size checks.
- Local automated tests for URL validation and session encryption.

## Not included / platform limits

- No arbitrary private-profile downloads merely because the user follows that profile.
- No scraping, login-cookie extraction, credential collection, or private-content bypass.
- No generic public Instagram downloader provider is wired in. `POST /api/resolve` validates the URL and reports that no authorized retrieval provider is configured.
- Stories, highlights, carousel child assets and media not returned with a downloadable `media_url` are not promised or downloaded by the connected-account gallery.
- Instagram Login is intended for professional Business / Creator accounts and supported assets the account authorizes. It does not expose arbitrary consumer accounts or all private posts.

## Meta app setup (required for connected-account tests)

1. Create a Meta app at https://developers.facebook.com/ and add the Instagram product / Instagram Login.
2. Configure the `instagram_business_basic` permission for the initial read-only connection.
3. Set the exact Valid OAuth Redirect URI to `https://YOUR-DOMAIN/api/instagram/callback`.
4. Configure the app's privacy policy URL and data-deletion process; complete any review / verification steps Meta requires before serving external users.
5. Copy `.env.example` to `.env.local` and set:
   - `INSTAGRAM_APP_ID`
   - `INSTAGRAM_APP_SECRET`
   - `INSTAGRAM_REDIRECT_URI` (must exactly match Meta's configured URI)
   - `SESSION_SECRET` (random, at least 32 characters)
6. Deploy with HTTPS. Never expose these secrets through `NEXT_PUBLIC_*`, client bundles, screenshots or source control.

For local testing, use an HTTPS tunnel and register its exact callback URL in Meta. Without valid credentials, the app displays a setup notice and the OAuth flow is disabled.

## Run locally

Requirements: Node.js 22.16+ and npm.

```bash
cp .env.example .env.local
npm install
npm test
npm run typecheck
npm run lint
npm run build
npm run start
```

Open http://localhost:3000. The official Instagram connection remains disabled until Meta credentials and a matching callback URL are supplied.

## API routes

- `POST /api/resolve` — validates post / reel / story / highlight URL shapes only.
- `GET /api/instagram/login` — begins Instagram OAuth with a random state value.
- `GET /api/instagram/callback` — exchanges the authorization code, obtains a long-lived token, reads the authorized profile and sets an encrypted HTTP-only session cookie.
- `GET /api/instagram/session` — reports connection status without returning tokens.
- `GET /api/instagram/media` — lists media exposed by the connected professional account.
- `GET /api/instagram/download?id=...` — fetches media metadata using the authorized API token and streams media only from allowed Instagram CDN hosts.
- `POST /api/instagram/logout` — clears the local connection cookie; revoke app authorization separately in Instagram / Meta settings.

## Production blockers before public launch

- **Session storage:** the encrypted cookie is suitable only for a single-user test deployment. For a public multi-user service, move access tokens to an encrypted server-side database / managed session store and keep only an opaque session ID in the cookie.
- **Rate limiting:** the URL validation limiter is process-local and not suitable for multi-instance production. Use a shared Redis / edge limiter and configure trusted proxy IP handling at the host.
- **Meta compliance:** complete the privacy policy, data deletion callback / instructions, platform review and any required business verification. Confirm the latest Meta platform terms and API permissions.
- **Operations:** add error monitoring that redacts access tokens and signed media URLs, backups / key rotation, uptime monitoring and abuse controls.
- **Real-device checks:** install as a PWA on iOS Safari and Android Chrome, test reconnect / token expiry / large media / poor network / offline mode.
- **Build verification:** run the commands above in a network-enabled Node 22 environment. This package was not built or deployed here because npm dependency installation timed out.

## Stack

- Next.js 16.5.0 / React 19.2 / TypeScript
- Node.js runtime for OAuth, API calls and streaming downloads
- System font stack; no remote font requests
- Service worker caches same-origin static assets only; API responses are never cached
