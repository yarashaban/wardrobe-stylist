# Wardrobe Stylist

A desktop app for cataloguing your wardrobe and getting outfit suggestions.
Built with Electron + React, with SQLite (better-sqlite3) for storage.

## Running the app

```bash
npm run dev
```

This starts the Vite dev server and opens the Electron window. Edits to
anything in `src/` hot-reload instantly; edits to `electron/` need a restart.

## Project structure

```
electron/          The Node.js side ("main process")
  main.js          Opens the window, handles IPC requests, stores photos
  preload.js       The bridge: exposes window.api.* functions to React
  db.js            All SQLite code: tables and queries
src/               The React side (what you see in the window)
  App.jsx          Tab navigation + shared items state
  components/      One file per screen, plus the shared ItemCard
  styles.css       All styling
index.html         Entry page that loads React
vite.config.js     Dev server / bundler config
```

## Where your data lives

- Database: `~/Library/Application Support/wardrobe-stylist/wardrobe.db`
- Photos: `~/Library/Application Support/wardrobe-stylist/images/`

Deleting those resets the app to a blank slate.

## Gotcha to remember

`better-sqlite3` is a native module compiled against a specific Electron
version. If you ever upgrade Electron and the app crashes on launch with a
`NODE_MODULE_VERSION` error, run:

```bash
npx prebuild-install --runtime=electron --target=<electron version>
```

inside `node_modules/better-sqlite3` (or `npm run rebuild` to compile from
source, which requires Xcode command line tools and a compatible version).
