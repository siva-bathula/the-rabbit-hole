# Featured exploration — frozen product spec

Decisions captured here define how the home-page featured exploration is loaded, generated, and stored. Treat this document as the source of truth unless explicitly revised.

## Home load behavior

1. **Full snapshot on every home load** via `GET /api/featured/today`.
   - The client receives a complete pack for the current calendar day: topic metadata, pre-built graph snapshot, explanation payloads needed for the initial view, and mode hints.
   - No partial or incremental “shell” response for the featured card; each load is a fresh fetch of the day’s snapshot.

## Explanation prefetch scope

2. **No L2 explanation prefetch.**
   - L2 (depth-2) node explanations are **not** pre-generated or prefetched for the full map.
   - L2 nodes are produced only on **two expanded L1 branches** chosen at generation time (same pattern as the static sample: one showcase branch deep, others ring-only until the user expands).

## Calendar catalog

3. **Rolling 365-day catalog.**
   - Source file: `server/data/featured-topics-2026.csv` — **365 rows** with consecutive calendar dates starting **2026-12-10** through **2027-12-09** (content order preserved; dates remapped at launch).
   - Remap with `node server/scripts/remapFeaturedCalendar.js [YYYY-MM-DD]` when you want a new anchor day.

4. **Default exploration mode**
   - Use the user’s **last saved mode** when available.
   - Otherwise default to **slow burn** (`slow`).

5. **CSV as generation source**
   - The CSV is the **authoritative catalog** for what to generate each day (`date`, `topic`, `title`, `blurb`, `category`).
   - Pipelines read a row by date; human editors adjust the CSV rather than hard-coding topics in app code.

## Firestore and pipeline

6. **Firestore collections** (canonical in production):
   - `featured_calendar/{date}` — `status`: `generating` | `ready` | `failed`, `packId`, lease timestamps.
   - `featured_packs/{packId}` — **immutable** snapshot for that IST day (`packId` = `YYYY-MM-DD`). Written once; never regenerated unless an operator runs with `--force`.

7. **Generation (server-only, once per day)**:
   - `featuredGenerator.js`: explore → explain root + all L1 → expand **two** L1 branches (L2 nodes only, no L2 explain).
   - `ensureFeaturedPackForDate()` checks Firestore first; if `ready`, **no LLM calls**. Otherwise claims a `generating` lease (multi-instance safe) and writes `featured_packs` + `featured_calendar`.
   - **No home page required:** Each container warms from Firestore on start and runs **proactive ensure** if today’s pack is missing (`ensureFeaturedPackForDate` + **Firestore lease** on `featured_calendar/{date}`).
   - Triggers: **server boot**, **00:05 IST daily** in-process timer (`FEATURED_IST_HOUR` / `FEATURED_IST_MINUTE`), `GET /api/featured/today` when `ready: false`, cache retry every 30 min while missing.
   - **Cloud Run scale-to-zero:** At 00:05 IST no instance may be running — add **Cloud Scheduler** once per day: `GET https://www.rabbitholeorg.org/api/health?featuredEnsure=1` (wakes the service, starts generation; no separate cron API). Or set **minimum instances = 1** so the IST timer runs in-container.
   - Default **on** in `NODE_ENV=production`; set `FEATURED_AUTO_GENERATE=0` to disable on-demand (CLI only).
   - **Manual:** `npm run featured:generate -- 2026-12-10` or `-- --force` to replace a day.

8. **Archive (past days)**:
   - Page: `/featured` — calendar; dates before **2026-12-10** disabled; through today (IST) enabled.
   - `GET /api/featured/archive/:dateKey` — **always reads Firestore** (`loadFeaturedPackForArchive`); does not use container cache. `Cache-Control: no-store`.
   - `GET /api/featured/calendar` — `firstDateKey`, `lastSelectableDateKey`, `todayDateKey`.

9. **Client reads (today)**:
   - Each container **warms an in-memory cache** on start (one Firestore read for today’s IST `dateKey` if the pack exists). `GET /api/featured/today` serves from that cache — no per-request Firestore reads.
   - Cache refreshes on IST day rollover and after this instance generates or discovers a ready pack. Restart pulls the latest from Firestore again.
   - Dev warm may fall back to `server/data/featured-packs/{date}.json` when Firestore is unavailable.
   - Client home load fetches the full snapshot; open uses `restore()` + last saved mode (`loadMode()`, else slow). Static vaccine sample remains fallback if the API has no ready pack.

## CSV columns

| Column     | Description |
|-----------|-------------|
| `date`    | `YYYY-MM-DD` |
| `topic`   | Full exploration query string for the Rabbit Hole explore API |
| `title`   | Short home card title (~60 chars) |
| `blurb`   | One-sentence home card teaser (~120 chars) |
| `category`| One of: `science`, `health`, `tech`, `money`, `society`, `india`, `earth`, `mind`, `history`, `everyday` |