# UI/UX revamp — implementation plan

Branch: `feat/ui-revamp`  
Status: **All passes implemented** (passes 1–6 + component backlog).

Mockup sources (HTML in Downloads): desktop home, mobile home (`mobile_homepage_mockup_1` is canonical for in-session mobile), desktop Slow Burn, desktop Graph (radial + focus + drawer).

## Fixed constraints

- **Follow mockups** for layout, hierarchy, and interaction intent.
- **No sign-in** — do not build auth UI, soft-gate modals/sheets, persona profiling, or sync CTAs.
- **No feature gating** — Save, quiz, subtopics, follow-up use existing behaviors only.

## Pass summary

| Pass | Scope | Status |
|------|--------|--------|
| 1 | Home revamp (`SearchBar`, `AppNavHeader`, `home/*`, tokens) | ✅ |
| 2 | `ExplorationHeader`, graph/slow flex layout, mobile tools tray | ✅ |
| 3 | Slow Burn 290px tree (progress, filter, legend), editorial column, child grid, bottom nav | ✅ |
| 4A–C | `NodeReaderPanel`, `GraphReaderDrawer`, focus mode, radial `GraphConstellationView` | ✅ |
| 5 | `MobileFocusRingGraph`, outline drawer, sibling rail, `MobileExplorationShell` | ✅ |
| 6 | Library/archive tokens, SEO copy (`siteSeo.js` + `index.html`), focus trap, brand depth chips | ✅ |

## Architecture

- Phases: `search` (home / library / featured-archive) | `graph` (exploration).
- Modes: `fast` = Graph (`GraphConstellationView` desktop, `MobileFocusRingGraph` &lt;sm; `Graph.jsx` for `meta_root`).
- Theme: `html[data-theme]` + `--rh-*`; Tailwind `brand.*`.
- Reader: `NodeOverlay` → `GraphReaderDrawer` | `BottomSheet` + `NodeReaderPanel`.
- Focus: `focusModeController.js` + `graphFocusHighlight` + constellation dimming.

## Component backlog (done)

| Component | Pass |
|-----------|------|
| `ExplorationHeader.jsx` | 2 |
| `NodeReaderPanel.jsx`, `GraphReaderDrawer.jsx`, `ui/BottomSheet.jsx` | 4A |
| `focusModeController.js` | 4B |
| `layoutRadialConstellation.js`, `GraphConstellationView.jsx` | 4C |
| `MobileExplorationShell.jsx`, `MobileFocusRingGraph.jsx`, `TopicOutlineDrawer.jsx`, `SlowBurnSiblingRail.jsx`, `SlowBurnChildGrid.jsx` | 5 |

## Also shipped (former deferrals)

- **Home featured preview sheet** (`HomeExplorationSheet`) on viewports &lt; `lg` before full explore.
- **Slow Burn inline follow-up** bar (`SlowBurnInlineFollowUp`) opens `FollowUpChatPanel` (no gating).
- CSP `font-src` already `'self' data:` in `server/index.js`.

## Quick reference

- Home: `handleSearch`, `openFeaturedExploration`, `switchToSession`
- Graph: `useGraph`, `GraphConstellationView`, `NodeOverlay`, `handleNodeClick`
- Slow burn: `SlowBurnView`, `useSlowBurn`, `FolderTree` (+ filter/progress)
- Featured preview: `featuredHomePreview.js`
- Preload copy: “load on demand” ⇔ `preloadRingEnabled === false`