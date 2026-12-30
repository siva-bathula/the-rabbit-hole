# The Rabbit Hole

An interactive AI-powered knowledge graph explorer. Enter any topic and dive infinitely deep through connected concepts.

## Setup

### 1. Get a DeepSeek API Key
Sign up at [platform.deepseek.com](https://platform.deepseek.com) and create an API key.

### 2. Configure the server
```bash
cd server
copy .env.example .env
# Edit .env and add your DEEPSEEK_API_KEY
```

### Abuse protection (production)

LLM routes (`/api/explore`, `/api/expand`, `/api/explain`, `/api/deepen`, `/api/quiz`, `/api/compare`, `/api/followup`) and **`POST /api/share`** expect **Cloudflare Turnstile**:

- **Server:** set `TURNSTILE_SECRET_KEY` in `server/.env`. Without it in production, those routes return `503` until configured (or set `DISABLE_TURNSTILE=1` only if you intentionally accept open endpoints).
- **Client:** set `VITE_TURNSTILE_SITE_KEY` in `client/.env` before `npm run build` so the SPA can mint tokens. Local dev can omit both keys; verification is skipped when no secret is set in development.
- **Localhost + Turnstile:** If you set `VITE_TURNSTILE_SITE_KEY` locally but the widget shows **“Turnstile verification failed”**, your Turnstile widget in Cloudflare must allow **`localhost`** / **`127.0.0.1`** (widget hostname settings), or use Cloudflare’s **[official dummy keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)** (`1x00000000000000000000AA` + matching secret) while developing.

- **Latency / sliding session:** The SPA exchanges one Turnstile widget token for a signed **`turnstileSession`** (`POST /api/turnstile/session`). Each successful AI response returns **`X-RH-Turnstile-Session`** so the browser can **slide** expiry without running Turnstile again until **idle** or **absolute max** lifetime is hit. Env: **`TURNSTILE_SESSION_SLIDE_SEC`** (seconds added per success; defaults like **`TURNSTILE_SESSION_TTL_SEC`**, default 600), **`TURNSTILE_SESSION_IDLE_SEC`** (default 1800), **`TURNSTILE_SESSION_MAX_ABS_SEC`** (default 86400). Tokens minted before sliding shipped only contain `{ exp }` (fixed window) until re-exchange. Optional **`TURNSTILE_SESSION_SECRET`** pins HMAC signing across deploys.

In production, **`/api/*`** (except `/api/health`) must arrive on an allowlisted host (`ALLOWED_ORIGINS` plus Firebase defaults for `GCLOUD_PROJECT`). A present **`Origin`** must be a full match (`https` + host + port) against that list, or the exact request origin on an allowlisted host. **`POST /api/*`** must send an allowed **`Origin`**. **`Sec-Fetch-Site: cross-site`** is rejected. **`localhost` origins are rejected on public production hosts.** Loopback requests to a local `npm start` process are still allowed so you can smoke-test the production build. Local Vite dev uses the proxy to a local API only. Turnstile blocks most scripted abuse that spoofs `Origin`.

**Signed-in quota bypass (server):** Gated routes read `Authorization: Bearer <Firebase ID token>`. Locally, verification needs **Application Default Credentials** (`gcloud auth application-default login`) and **`GCLOUD_PROJECT=therabbithole-491011`** in `server/.env` (same project as the client `VITE_FIREBASE_*` vars). If sign-in works in the UI but explore still says free previews are used, check the server log for `[auth] verifyIdToken failed` and fix ADC/project id.

**Anonymous free tier:** Before sign-in, each visitor may call **`POST /api/explore`**, **`POST /api/expand`** (including **`/api/expand/root-level`**), **`POST /api/explain`**, **`POST /api/deepen`**, **`POST /api/quiz`**, and **`POST /api/followup`** only **`GUEST_FREE_USAGE_LIMIT`** times total (default **10**). In production, counts are enforced per **client IP** (`CF-Connecting-IP` / forwarded IP) in Firestore collection **`guest_free_usage`** (`ip:…` doc ids) so **incognito cannot reset the cap** on the same network. On **localhost**, enforcement falls back to **`X-RH-Guest-Id`** (`guest:…` docs). Signed-in users send **`Authorization: Bearer <Firebase ID token>`** and skip the cap. Disable with **`GUEST_USAGE_GATE_ENABLED=0`**, IP binding with **`GUEST_QUOTA_BY_IP=0`**, or local-only memory store with **`GUEST_USAGE_STORE=memory`** in `server/.env`.

**Sign-in (client):** Set the **`VITE_FIREBASE_*`** vars in `client/.env` (see `client/.env.example`; `VITE_FIREBASE_AUTH_DOMAIN` is usually `PROJECT_ID.firebaseapp.com`). In [Firebase Console → Authentication](https://console.firebase.google.com/project/therabbithole-491011/authentication/providers), click **Get started** if the product was never opened, then **Sign-in method**: enable **Google** (support email required) and **Facebook** (app ID + secret). **`auth/configuration-not-found`** means that provider is still off or Auth was not initialized. Under **Settings → Authorized domains**, add `localhost`, `127.0.0.1`, and your production host. Rebuild the client after env changes.

**Facebook provider:** Firebase will not save Facebook until you paste an **App ID** and **App secret** from [Meta for Developers](https://developers.facebook.com/). Create an app (use case such as *Authenticate and request data from users with Facebook Login*), add the **Facebook Login** product, then **Facebook Login → Settings → Valid OAuth Redirect URIs** add `https://therabbithole-491011.firebaseapp.com/__/auth/handler` (swap project id if different). Copy **App ID** and **App secret** from **Settings → Basic** into Firebase → Authentication → Facebook → Save.

**Meta “domain isn’t included in the app’s domains”:** In the Meta app → **Settings → Basic**, **App domains** (no `https://`) must list every host users sign in from, e.g. `rabbitholeorg.org`, `therabbithole-491011.firebaseapp.com`, `localhost` for local preview. Add a **Website** platform if missing: **Site URL** should match how you open the app (`http://localhost:4000/` or `https://rabbitholeorg.org/`). Facebook is unreliable on `127.0.0.1` — prefer `http://localhost:4000` locally. **Facebook Login → Settings:** enable **Client OAuth login** and **Web OAuth login**; redirect URI must include the Firebase handler above. **Live** mode needs privacy policy URL + testers until review. Google-only sign-in does not need a Meta app.

**Sign-in CSP:** The production server `Content-Security-Policy` must allow Firebase Auth (`apis.google.com`, `identitytoolkit.googleapis.com`, `securetoken.googleapis.com`, `accounts.google.com`, `*.firebaseapp.com`, Facebook `connect.facebook.net` / login frames). If you see `auth/internal-error` on Google/Facebook, check the browser console for CSP violations and authorized domains (`localhost`, `127.0.0.1`, and your public host).

**Firebase API key 403 / `auth/permission-denied-on-the-service`:** Google sign-in uses **Identity Toolkit** inside a popup on `*.firebaseapp.com`. If Installations POST returns **403** or the modal shows **permission-denied-on-the-service**, the **browser API key** (`VITE_FIREBASE_API_KEY`) is misconfigured (not CSP). In [Google Cloud Console](https://console.cloud.google.com/apis/credentials?project=therabbithole-491011) → **Credentials**, open that **API key** (not an OAuth client ID). **HTTP referrers** must include your app **and** the auth iframe host, e.g. `http://127.0.0.1:4000/*`, `http://localhost:3000/*`, `https://rabbitholeorg.org/*`, `https://therabbithole-491011.firebaseapp.com/*`, `https://therabbithole-491011.web.app/*`. **API restrictions:** use **Don’t restrict key**, or allow at least **Identity Toolkit API**, **Token Service API**, and **Firebase Installations API**. Enable those APIs under **Enabled APIs** if needed. Wait a few minutes after saving.

**Rate limits:** **LLM routes** (`explore`, `expand`, `explain`, `deepen`, `quiz`, `compare`, `followup`) — default **40 requests per minute per visitor IP** (`API_RATE_LIMIT_MAX`; keyed on **`CF-Connecting-IP`** behind Cloudflare). **`POST /api/share`** defaults to **15/min** (`SHARE_RATE_LIMIT_MAX`). **`POST /api/search-log`** defaults to **60/min** (`WRITE_RATE_LIMIT_MAX`). **`POST /api/client-event`** defaults to **100/min** (`CLIENT_EVENT_RATE_LIMIT_MAX`). Reads (`featured`, `trending`, share GET, etc.) are not counted. Shared Firestore counter in production by default.

**Rate-limit Firestore growth:** Each client IP gets a document in `api_rate_limits`. Every hit refreshes `expireAt` (~1 day after last request). The server runs a periodic job (default every 6 hours) that deletes documents where **`expireAt` ≤ now**. Disable with `RATE_LIMIT_CLEANUP_ENABLED=0`; interval via `RATE_LIMIT_CLEANUP_INTERVAL_MS` (minimum 60000).

For hands-off cleanup in GCP, enable a **Firestore TTL policy** on collection `api_rate_limits`, field **`expireAt`** (Console → Firestore → TTL, or `gcloud firestore fields ttls update expireAt --collection-group=api_rate_limits --enable-ttl`). TTL deletion is eventually consistent; the app job is a useful backup until TTL is enabled.

**Edge:** Putting the site behind **Cloudflare** (Bot Fight Mode, rate rules) adds another layer on top of application checks.

### Hide origin / block direct Cloud Run access

Traffic should flow **users → Cloudflare → Firebase Hosting → Cloud Run**, not to a public `*.run.app` URL.

**1. Cloud Run ingress (GCP — blocks raw `*.run.app`)**

```bash
gcloud run services update the-rabbit-hole \
  --project=therabbithole-491011 \
  --region=asia-south1 \
  --ingress=internal-and-cloud-load-balancing
```

Firebase Hosting rewrites still reach the service; casual `curl https://….run.app/…` should not.

**2. Edge secret (app + Cloudflare — blocks bypassing Cloudflare on your custom domain)**

Generate a long random secret and set it on Cloud Run (same value everywhere):

```bash
openssl rand -hex 32
```

- **Cloud Run env:** `RH_EDGE_SECRET=<that value>`
- **Cloudflare** → Rules → Transform Rules → **Modify Request Header** (origin request):
  - When: `(http.host eq "rabbitholeorg.org" or http.host eq "www.rabbitholeorg.org")`
  - Set static header: `X-RH-Edge-Secret` = same secret

The server accepts **`/api/*`** on custom-domain hosts when either the secret matches **or** standard Cloudflare origin headers are present (`CF-Connecting-IP`, etc.). Firebase Hosting often forwards Cloudflare headers but may strip custom `X-RH-*` headers — the CF check keeps the site working. Firebase default URLs (`*.web.app`, `*.firebaseapp.com`) are exempt. Direct `*.run.app` requests get **404**.

**Site broken with 403 on `/api`?** Remove `RH_EDGE_SECRET` from Cloud Run to restore service immediately, then redeploy after pulling the latest code.

**3. Authenticated Origin Pulls (optional, stronger)**

Cloudflare can present a client certificate to the origin. With **Firebase Hosting** in front of Cloud Run, the TLS origin is Google — not your Node process — so AOP is configured on Cloudflare → Firebase, not in Express. The edge secret above is the practical fit for this stack.

After deploy, verify: custom domain works in the browser; `curl https://….run.app/api/health` fails; `curl https://rabbitholeorg.org/api/trending` without the secret fails.

### Development (two terminals)
```bash
# Terminal 1 — API server on :4000
cd server && npm run dev

# Terminal 2 — Vite dev server on :3000 (proxies /api to :4000)
cd client && npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### Production (single server)
```bash
# Build React into server/public/
npm run build

# Start Express serving everything on one port
npm start
```
Express serves the React SPA at `/` and the API at `/api/*` — one process, one port, one dyno.

### SEO structured data (Phase 2)

Home (`/`), Featured (`/featured`), and learn guides inject **JSON-LD** (`WebSite`, `Organization`, `BreadcrumbList`, `Article` / `CollectionPage`, `ItemList` on the archive). Validate with [Google Rich Results Test](https://search.google.com/test/rich-results) after deploy.

### Sandbox (test branch on Firebase)

Parallel stack: Cloud Run **`the-rabbit-hole-sandbox`** + Hosting site **`therabbithole-sandbox`**. Step-by-step setup and deploy commands: **[docs/sandbox-deploy.md](docs/sandbox-deploy.md)**.

```bash
chmod +x scripts/deploy-sandbox.sh
./scripts/deploy-sandbox.sh
```

### Deploy to Cloud Run (required for code changes)

Custom domains use **Firebase Hosting → Cloud Run**. `firebase deploy --only hosting` updates rewrites only; it does **not** rebuild the Node container. With multiple Hosting targets, deploy production explicitly: `firebase deploy --only hosting:production`.

**Site verification** (e.g. `BingSiteAuth.xml`): keep a copy under repo `public/` (Firebase static) **and** `client/public/` (Vite → `server/public/` + allowlist in `server/index.js`). After adding a file, run hosting deploy and/or Cloud Run deploy so production returns 200.

```bash
chmod +x scripts/deploy-cloud-run.sh
./scripts/deploy-cloud-run.sh
firebase deploy --only hosting:production --project therabbithole-491011
```

After deploy, confirm the live revision (not an old cached shell):

```bash
curl -s https://rabbitholeorg.org/api/build-info
curl -s https://rabbitholeorg.org/ | grep -o 'assets/index-[^"]*\\.js'
curl -sI https://rabbitholeorg.org/ | grep -i cache-control   # expect: no-cache, must-revalidate
```

### Google Ad Manager (optional)

The explain overlay can show a **GAM** slot that **refreshes when the user opens another node** (targeting keys: `rh_topic`, `rh_root`, `rh_session`, `rh_node`).

1. Create an [Ad Manager](https://admanager.google.com/) account and an **ad unit** (e.g. `rh_explain_bottom`, sizes 300×250 / 320×50 / fluid).
2. Add **key-values** in GAM matching the app: `rh_topic`, `rh_root`, `rh_session`, `rh_node` (for line-item rules later).
3. For testing, create a **line item** with **Google AdSense** or house creatives backfill.
4. Copy `client/public/ads.txt.example` → `client/public/ads.txt` with your `pub-…` id.
5. In `client/.env`: `VITE_GAM_AD_UNIT=/YOUR_NETWORK_CODE/rh_explain_bottom` (path from GAM → Inventory).
6. `npm run build` and deploy. CSP in `server/index.js` already allows GPT domains.

Until `VITE_GAM_AD_UNIT` is set, no ad code runs. Optional: `VITE_GAM_MIN_REFRESH_MS` (default 2000) limits rapid node hopping.

### Policy pages (AdSense / trust)

Static pages ship in the build and are linked from the home footer:

| URL | Purpose |
|-----|---------|
| `/how-it-works.html` | Graph vs Slow Burn, add subtopics, sessions, share |
| `/about.html` | What the site is, AI disclosure, contact |
| `/privacy.html` | Privacy, cookies, Google ads, analytics, LLM processing |
| `/terms.html` | Terms of use, AI disclaimer, acceptable use |

Use `https://rabbitholeorg.org/privacy.html` (or your domain) in the AdSense application. Have a lawyer review before relying on these in production.

### Affiliate links (optional)

Explain responses can include **automated search deeplinks** (Amazon Books category when relevant, Flipkart, Udemy, etc.) from the node label + visitor country. Configure in `server/.env` — see `server/.env.example` (`AMAZON_IN_ASSOC_TAG`, …). Links appear under **Resources → Explore & shop** when at least one partner id is set. Local dev: `AFFILIATE_DEV_COUNTRY=IN`.

## How to Use

- **Enter a topic** on the landing screen (e.g. "Quantum Mechanics", "The Roman Empire")
- **Click any node** to read an explanation in the overlay panel
- **Add subtopics** in the overlay (or Slow Burn footer) grows that node with new branches on the map
- **Scroll / pinch** to zoom, **drag** to pan, **drag nodes** to rearrange
- **New Search** returns to the landing screen

## Color Legend

| Color | Meaning |
|-------|---------|
| 🟡 Gold | Root topic |
| 🔵 Blue | Unexplored node |
| 🩵 Cyan | Expanded node |
| 🟣 Purple | Currently selected |
