# Wardrobe Stylist — Project Plan

## 1. The full vision

A personal AI stylist as a desktop app:

1. **Photograph your clothes** → the app uses the Anthropic API (Claude
   vision) to auto-tag each item: category, color, warmth, formality (1–5),
   season, fabric.
2. **Each morning** it suggests an outfit based on the weather in Amman,
   Jordan (Open-Meteo API), the occasion you select, and your style profile.
3. **It acts like a stylist**: explains why an outfit works, suggests bold
   but wearable combinations, and learns from your accept/reject feedback.
4. **Monthly shopping advice**: suggests 1–3 items to buy within a budget
   you set, choosing pieces that unlock the most new outfits.

## 2. Phases

| Phase | What it adds | Status |
|---|---|---|
| **1** | App shell (sidebar layout), items database, manual wardrobe management: add item with photo + attributes, grid view, edit, delete | ✅ **built** |
| **2** | Today's Outfit: Open-Meteo weather for Amman + occasion picker + Claude-powered outfit suggestion with explanation + accept/reject/modify feedback (stored in outfit_feedback table, fed back into future suggestions) | ✅ **built** |
| **3a** | Claude vision auto-tagging on photo upload (model: claude-opus-4-8, structured outputs); API key stored encrypted via Electron safeStorage; Settings screen | ✅ **built** |
| **3b** | Stylist-quality explanations via the Anthropic API; accept/reject feedback loop | ✅ **built** (part of phase 2 build) |
| **4a** | Style profile in Settings (description, loved/avoided colors, no-gos) — stated taste outranks feedback history and Wada palettes in the prompt; stored in profile.json | ✅ **built** |
| **4** | Shopping advisor: monthly budgeted suggestions (1–3 items) that maximize new outfit combinations; budget + currency in Settings; shops prioritized The Outnet → Net-a-Porter (sale only) → others; suggestion sets saved per month | ✅ **built** |

Settings (style profile, budget, API keys) grows alongside whichever phase
needs it.

Post-launch additions: packaged macOS app (electron-builder, custom icon,
`npm run dist` → release/), and a watch folder (Settings) — photos dropped
there are auto-tagged and added; originals move to an `Added` subfolder.

## 3. Tech stack

| Layer | Tool | Why |
|---|---|---|
| Desktop shell | Electron 41 | Runs a web app as a native desktop window |
| UI | React 19 | Component-based UI, hot-reloads while developing |
| Dev server / bundler | Vite | Fast development experience, builds for production |
| Storage | SQLite via better-sqlite3 | A real database in a single local file, no server |
| AI (Phase 3+) | Anthropic API | Claude vision for tagging, Claude for styling advice |
| Weather (Phase 2+) | Open-Meteo | Free, no API key needed |

## 4. Architecture — the three-process picture

The most important concept in Electron:

```
┌─────────────────────────┐         ┌──────────────────────────────┐
│  MAIN PROCESS (Node.js) │   IPC   │  RENDERER (the window)       │
│  electron/main.js       │◄───────►│  React app in src/           │
│  electron/db.js         │         │                              │
│                         │         │  Can ONLY talk to the main   │
│  • opens the window     │         │  process through window.api  │
│  • owns the SQLite DB   │         └──────────────────────────────┘
│  • copies photos to disk│                      ▲
│  • file-picker dialogs  │   ┌──────────────────┘
└─────────────────────────┘   │
              ▲               │
              │   ┌───────────┴──────────────┐
              └───┤  PRELOAD (the bridge)    │
                  │  electron/preload.js     │
                  │  defines window.api.*    │
                  └──────────────────────────┘
```

- **Main process** = plain Node.js. It can read files, open dialogs, and use
  SQLite. The React side cannot do any of that (browser security rules).
- **Preload script** = the only bridge. It exposes a small, fixed list of
  functions (`window.api.getItems()`, `window.api.addItem(...)`, …) to React.
- **IPC** (inter-process communication) = how a `window.api` call travels to
  the main process and how the answer comes back. Each call has a matching
  `ipcMain.handle('items:get', ...)` in `main.js`.

Photos are served to React through a custom `wardrobe://` URL scheme
(registered in `main.js`), because a web page is not allowed to load
arbitrary files from your disk. When Phase 3 arrives, API calls to
Anthropic will also live in the main process, keeping the API key out of
the renderer.

## 5. Data model (Phase 1)

One table so far, defined in `electron/db.js`:

```
items
─────
id
image          photo filename (stored in the app's images folder)
category       top | bottom | dress | shoes | outerwear | accessory
subcategory    free text, e.g. "t-shirt", "blazer"
colors         comma-separated, e.g. "navy, white"
pattern        solid | striped | plaid | floral | graphic | other
warmth         1 (very light) … 5 (very warm)
formality      1 (very casual) … 5 (very formal)
seasons        comma-separated, e.g. "spring,summer"
fabric         free text, e.g. "cotton"
notes          free text
created_at
```

These attributes were chosen because Phase 2's outfit logic needs them:
warmth maps to temperature, formality maps to occasion, seasons and colors
drive matching. Phase 3's Claude vision tagging fills the same fields
automatically.

Later phases add tables for outfits, feedback, style profile, and
shopping suggestions.

The database file and photos live in
`~/Library/Application Support/wardrobe-stylist/`. While the schema is
still evolving, a schema-version bump wipes and recreates the tables
(see `SCHEMA_VERSION` in `db.js`); once real data accumulates this
becomes a proper migration.

## 6. UI structure (Phase 1)

```
App.jsx                  sidebar navigation, picks which screen to show
├── Wardrobe.jsx         item grid, category filter, owns the items state
│   ├── ItemCard.jsx     one item: photo, key attributes, edit/delete
│   └── ItemForm.jsx     add/edit modal with all attribute fields
└── Placeholder.jsx      stub for Today's Outfit / Shopping / Settings
```

## 7. Known gotcha: native modules

`better-sqlite3` contains compiled C++ that must match the Electron
version exactly. Electron is pinned to 41.x because better-sqlite3 12.10
has no prebuilt binary for Electron 42 yet. After any Electron upgrade run:

```bash
cd node_modules/better-sqlite3
npx prebuild-install --runtime=electron --target=<electron version>
```
