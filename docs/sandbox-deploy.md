# Sandbox deploy (Firebase Hosting + Cloud Run)

Use a **second Hosting site** and **second Cloud Run service** so production (`the-rabbit-hole` → rabbitholeorg.org) stays untouched.

| Environment | Cloud Run service | Firebase Hosting target | Typical URL |
|---------------|-------------------|-------------------------|-------------|
| Production | `the-rabbit-hole` | `production` | Custom domain + `therabbithole-491011.web.app` |
| Sandbox | `the-rabbit-hole-sandbox` | `sandbox` | `https://therabbithole-sandbox.web.app` |

---

## One-time setup (you do these once)

### Step 1 — CLI login and project

```bash
gcloud auth login
gcloud config set project therabbithole-491011
firebase login
```

### Step 2 — Create the sandbox Hosting site

```bash
firebase hosting:sites:create therabbithole-sandbox --project therabbithole-491011
```

If the name is taken, pick another (e.g. `rabbithole-ui-sandbox`) and update:

- `.firebaserc` → `targets…sandbox` array with that **site id**
- `DEPLOY_VERIFY_URL` when running deploy scripts (see below)

List sites:

```bash
firebase hosting:sites:list --project therabbithole-491011
```

### Step 3 — Confirm deploy targets

The repo maps:

- `production` → site `therabbithole-491011`
- `sandbox` → site `therabbithole-sandbox`

If your live production site id differs, fix `.firebaserc` or re-apply:

```bash
firebase target:apply hosting production YOUR_PROD_SITE_ID --project therabbithole-491011
firebase target:apply hosting sandbox therabbithole-sandbox --project therabbithole-491011
```

### Step 4 — Allow Cloud Run ↔ Firebase (first deploy)

On first sandbox deploy, Cloud Run may ask to grant the Firebase service account **Cloud Run Invoker** on `the-rabbit-hole-sandbox`. Accept the prompt when `gcloud run deploy` offers it.

### Step 5 — Sandbox server environment variables

`server/.env` is **not** in the Docker image. After the **first** Cloud Run deploy, set env on the sandbox service.

**Quick UI testing** (AI routes open; do not use on production):

```bash
gcloud run services update the-rabbit-hole-sandbox \
  --project=therabbithole-491011 \
  --region=asia-south1 \
  --update-env-vars "GCLOUD_PROJECT=therabbithole-491011,DISABLE_TURNSTILE=1"
```

If the UI still runs the Turnstile widget (a site key is baked into `client/.env`), either set **`VITE_DISABLE_TURNSTILE=1`** in `client/.env` before `./scripts/deploy-sandbox.sh`, or the SPA will auto-skip the widget once it reads **`verificationDisabled: true`** from `GET /api/build-info`. After only changing Cloud Run env vars (no rebuild), hard-refresh the sandbox tab.

**Turnstile timeout on sandbox:** Production Turnstile widgets must list **`therabbithole-sandbox.web.app`** under **Hostname Management** (in addition to `rabbitholeorg.org` / `localhost`). The widget must be **Invisible** to match the client integration. Otherwise you will see *Verification timed out* before explore works.

**Full API testing** — copy vars from production (Console → Cloud Run → `the-rabbit-hole` → Variables & secrets), or:

```bash
gcloud run services describe the-rabbit-hole \
  --project=therabbithole-491011 \
  --region=asia-south1 \
  --format=yaml
```

Then set the same keys on `the-rabbit-hole-sandbox` (at minimum `DEEPSEEK_API_KEY`, `GEMINI_API_KEY`, Turnstile keys if not disabling Turnstile).

**CORS / allowed origins** — if your sandbox hostname is not the default `PROJECT_ID.web.app`, add it:

```bash
gcloud run services update the-rabbit-hole-sandbox \
  --region=asia-south1 \
  --update-env-vars "ALLOWED_ORIGINS=https://rabbitholeorg.org,https://www.rabbitholeorg.org,https://therabbithole-sandbox.web.app"
```

(`GCLOUD_PROJECT` already allows `https://therabbithole-491011.web.app`; a **dedicated** sandbox site URL may need the line above.)

### Step 6 — Client build-time config

Docker build includes **`client/.env`** (Turnstile site key, Firebase analytics, ads). Set what you want baked into the sandbox bundle before deploying.

Make scripts executable:

```bash
chmod +x scripts/deploy-cloud-run.sh scripts/deploy-cloud-run-sandbox.sh scripts/deploy-sandbox.sh
```

---

## Every sandbox deploy (UI revamp, branches, etc.)

From repo root, on your branch (e.g. `feat/ui-revamp`):

```bash
./scripts/deploy-sandbox.sh
```

That:

1. Builds and deploys **`the-rabbit-hole-sandbox`** (`RH_BUILD_ID` = current git SHA).
2. Runs **`firebase deploy --only hosting:sandbox`** (production Hosting unchanged).

Verify:

```bash
curl -s https://therabbithole-sandbox.web.app/api/build-info
```

Compare `buildId` to `git rev-parse --short HEAD`.

**Cloud Run only** (no Hosting rewrite change):

```bash
./scripts/deploy-cloud-run-sandbox.sh
```

**Custom sandbox URL** (if site id ≠ `therabbithole-sandbox`):

```bash
DEPLOY_VERIFY_URL=https://YOUR-SITE.web.app ./scripts/deploy-sandbox.sh
```

---

## Production deploy (unchanged intent)

```bash
./scripts/deploy-cloud-run.sh
firebase deploy --only hosting:production --project therabbithole-491011
```

Or Hosting-only when only `public/` static files changed:

```bash
firebase deploy --only hosting:production --project therabbithole-491011
```

---

## Notes

- Sandbox shares **Firestore**, featured packs, and rate limits with production — fine for UI tests; avoid load tests or destructive experiments unless you use a separate GCP project.
- `firebase deploy --only hosting` without a target deploys **all** targets in `firebase.json`; use `:production` or `:sandbox` deliberately.
- Ingress hardening (`RH_EDGE_SECRET`, blocked `*.run.app`) still applies; use the **Firebase sandbox URL**, not a raw `run.app` link.