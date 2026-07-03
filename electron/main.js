// The "main process" — the Node.js side of the app.
// It opens the window, owns the database, and answers requests from React.
const { app, BrowserWindow, ipcMain, dialog, protocol, net, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const db = require('./db');
const settings = require('./settings');
const ai = require('./ai');
const weather = require('./weather');
const watcher = require('./watcher');
const Anthropic = require('@anthropic-ai/sdk');

// Pin the data folder to the same place in dev and in the packaged app,
// so your wardrobe follows you between `npm run dev` and the .app version.
app.setPath('userData', path.join(app.getPath('appData'), 'wardrobe-stylist'));

// Where item photos are stored, e.g. ~/Library/Application Support/wardrobe-stylist/images
let imagesDir;
let mainWindow;
let watcherActive = false;
let lastSuggestedIds = []; // what "Style me" proposed last, for the variety rule

// Called by the watcher for each new photo dropped into the watch folder:
// tag it with AI, add it to the wardrobe, archive the original, tell React.
async function handleDroppedPhoto(filePath) {
  const apiKey = settings.getApiKey();
  if (!apiKey) return; // watcher idles until a key is set

  // Tag first — if the AI call fails, nothing is half-added.
  const tags = await ai.tagImage(apiKey, filePath);

  const filename = `item-${Date.now()}${path.extname(filePath).toLowerCase()}`;
  fs.copyFileSync(filePath, path.join(imagesDir, filename));

  const item = db.addItem({
    image: filename,
    category: tags.category,
    subcategory: tags.subcategory,
    colors: tags.colors,
    pattern: tags.pattern,
    warmth: tags.warmth,
    formality: tags.formality,
    seasons: tags.seasons.join(','),
    fabric: tags.fabric,
    notes: 'Added automatically from the watch folder',
  });

  // Move the original into Added/ so it can't be processed twice.
  const addedDir = path.join(path.dirname(filePath), 'Added');
  fs.mkdirSync(addedDir, { recursive: true });
  fs.renameSync(filePath, path.join(addedDir, path.basename(filePath)));

  mainWindow?.webContents.send('watch:item-added', item);
}

function restartWatcher() {
  const { watchFolder } = settings.getProfile();
  watcherActive = watcher.startWatching(watchFolder, handleDroppedPhoto);
}

// Our custom "wardrobe://" URL scheme lets the React app display stored photos.
// (A web page can't read arbitrary files from disk, so we serve them ourselves.)
protocol.registerSchemesAsPrivileged([
  { scheme: 'wardrobe', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      // The preload script is the only bridge between React and this file.
      preload: path.join(__dirname, 'preload.js'),
    },
  });
  mainWindow = win; // remembered so the watch folder can notify React

  // Links with target="_blank" (e.g. shop links) open in the real browser,
  // never inside the app window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });

  if (app.isPackaged) {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  } else {
    win.loadURL('http://localhost:5173'); // Vite dev server
  }
}

app.whenReady().then(() => {
  // Set up storage
  const userData = app.getPath('userData');
  imagesDir = path.join(userData, 'images');
  fs.mkdirSync(imagesDir, { recursive: true });
  db.initDatabase(userData);
  settings.initSettings(userData);

  // Serve wardrobe://images/<filename> from the images folder
  protocol.handle('wardrobe', (request) => {
    const url = new URL(request.url);
    const filename = decodeURIComponent(url.pathname.slice(1));
    const filePath = path.join(imagesDir, filename);
    if (!filePath.startsWith(imagesDir)) {
      return new Response('Forbidden', { status: 403 }); // block "../" tricks
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });

  // ---- IPC handlers: each one answers a window.api.* call from React ----
  ipcMain.handle('items:get', () => db.getItems());
  ipcMain.handle('items:add', (_event, item) => db.addItem(item));
  ipcMain.handle('items:update', (_event, id, item) => db.updateItem(id, item));

  ipcMain.handle('items:delete', (_event, id) => {
    // Remove the photo file too, so deleted items don't leave orphans behind.
    const item = db.getItem(id);
    db.deleteItem(id);
    if (item?.image) {
      fs.rm(path.join(imagesDir, item.image), { force: true }, () => {});
    }
  });

  // ---- API key management (key stays in the main process) ----
  ipcMain.handle('settings:hasApiKey', () => settings.hasApiKey());
  ipcMain.handle('settings:setApiKey', (_event, key) => settings.setApiKey(key));
  ipcMain.handle('settings:clearApiKey', () => settings.clearApiKey());
  ipcMain.handle('profile:get', () => settings.getProfile());
  ipcMain.handle('profile:set', (_event, profile) => settings.setProfile(profile));

  // ---- Watch folder ----
  ipcMain.handle('watch:status', () => ({
    folder: settings.getProfile().watchFolder || null,
    active: watcherActive,
    hasKey: settings.hasApiKey(),
  }));

  ipcMain.handle('watch:choose', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Choose a folder to watch for new clothing photos',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (canceled || filePaths.length === 0) return null;
    const profile = settings.getProfile();
    settings.setProfile({ ...profile, watchFolder: filePaths[0] });
    restartWatcher();
    return { folder: filePaths[0], active: watcherActive };
  });

  ipcMain.handle('watch:disable', () => {
    const profile = settings.getProfile();
    settings.setProfile({ ...profile, watchFolder: '' });
    watcher.stopWatching();
    watcherActive = false;
  });

  // Sends a stored photo to Claude and returns suggested item attributes.
  // Errors are returned as { error } instead of thrown, so React can show
  // a friendly message rather than crashing.
  ipcMain.handle('ai:tagImage', async (_event, filename) => {
    const apiKey = settings.getApiKey();
    if (!apiKey) return { error: 'No API key set. Add one in Settings to enable auto-tagging.' };
    try {
      const tags = await ai.tagImage(apiKey, path.join(imagesDir, filename));
      return { tags };
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) {
        return { error: 'Your API key was rejected. Check it in Settings.' };
      }
      if (err instanceof Anthropic.APIError) {
        return { error: `The AI service returned an error (${err.status}). Try again in a moment.` };
      }
      return { error: err.message };
    }
  });

  // ---- Today's Outfit ----
  ipcMain.handle('weather:get', async () => {
    try {
      return { weather: await weather.getAmmanWeather() };
    } catch (err) {
      return { error: `Could not fetch the weather: ${err.message}` };
    }
  });

  // Asks Claude for an outfit from the user's actual wardrobe.
  // We also pass recent feedback so suggestions learn the user's taste.
  ipcMain.handle('stylist:suggest', async (_event, { weather: w, occasion, modifyNote, previousItemIds, anchorItemId }) => {
    const apiKey = settings.getApiKey();
    if (!apiKey) return { error: 'No API key set. Add one in Settings first.' };

    const items = db.getItems();
    if (items.length < 3) {
      return { error: 'Add a few more items to your wardrobe first — the stylist needs at least a top, a bottom, and shoes to work with.' };
    }

    // Resolve feedback item ids to names so Claude sees "white linen shirt",
    // not just "item 7".
    const nameById = Object.fromEntries(items.map((i) => [i.id, i.subcategory || i.category]));
    const feedback = db.getRecentFeedback(20).map((f) => ({
      verdict: f.verdict,
      occasion: f.occasion,
      items: JSON.parse(f.item_ids).map((id) => nameById[id]).filter(Boolean),
      comment: f.comment,
    }));

    // The previous suggestion, by id and name, so Claude can avoid repeating it.
    const previousSuggestion = lastSuggestedIds
      .map((id) => ({ id, name: nameById[id] }))
      .filter((entry) => entry.name);

    // The lookbook: saved combinations the stylist must not suggest again.
    const savedSets = db.getAcceptedOutfits()
      .map((row) => JSON.parse(row.item_ids).filter((id) => nameById[id]))
      .filter((set) => set.length > 0);
    const savedOutfits = savedSets.map((ids) => ({
      item_ids: ids,
      items: ids.map((id) => nameById[id]),
    }));

    // "Repeats a saved look" = identical, or one contains the other
    // (the same combination plus/minus an accessory is still the same look).
    const repeatsSaved = (ids) =>
      savedSets.some(
        (set) => set.every((id) => ids.includes(id)) || ids.every((id) => set.includes(id))
      );

    // Physical impossibilities: an outfit can't contain two bottoms, two
    // pairs of shoes, etc. Returns a description of the problem, or null.
    const structureProblem = (list) => {
      const count = (cat) => list.filter((i) => i.category === cat).length;
      if (count('bottom') > 1) return 'it included two bottoms — trousers and a skirt cannot be worn at the same time.';
      if (count('shoes') > 1) return 'it included two pairs of shoes.';
      if (count('top') > 1) return 'it included two tops.';
      if (count('dress') > 1) return 'it included two dresses.';
      if (count('dress') > 0 && count('bottom') > 0) return 'it paired a dress with a separate bottom, which cannot be worn together.';
      if (count('dress') > 0 && count('top') > 0) return 'it paired a dress with a separate top.';
      if (count('outerwear') > 1) return 'it included two outerwear pieces.';
      return null;
    };

    // "Style around this piece": the chosen item must be in the outfit.
    const anchorSource = anchorItemId ? items.find((i) => i.id === anchorItemId) : null;
    if (anchorItemId && !anchorSource) {
      return { error: 'That item is no longer in your wardrobe.' };
    }
    const anchorItem = anchorSource
      ? { id: anchorSource.id, name: nameById[anchorSource.id] }
      : null;

    try {
      const params = {
        items, weather: w, occasion, profile: settings.getProfile(), feedback,
        modifyNote, previousItemIds, previousSuggestion, savedOutfits, anchorItem,
      };
      let result = await ai.suggestOutfit(apiKey, params);
      // Trust but verify: only keep ids that actually exist in the wardrobe.
      const resolve = (r) => r.item_ids.map((id) => items.find((i) => i.id === id)).filter(Boolean);
      let chosen = resolve(result);

      // Hard rules, checked in code. If one broke, retry once with a sterner note.
      const ruleBroken = () => {
        const ids = chosen.map((i) => i.id);
        if (anchorItem && !ids.includes(anchorItem.id)) {
          return 'it did not include the piece the user chose to build the outfit around.';
        }
        const impossible = structureProblem(chosen);
        if (impossible) return impossible;
        // The anchor is allowed to repeat — it's the whole point.
        const repeats = ids.filter(
          (id) => lastSuggestedIds.includes(id) && id !== anchorItem?.id
        ).length;
        if (!modifyNote && previousSuggestion.length > 0 && repeats > 1) {
          return 'it repeated more than one item from your previous suggestion.';
        }
        if (repeatsSaved(ids)) {
          return 'it duplicated a combination that is already in the saved outfits list.';
        }
        return null;
      };

      const strictNote = ruleBroken();
      if (strictNote) {
        result = await ai.suggestOutfit(apiKey, { ...params, strictNote });
        chosen = resolve(result);
      }

      if (chosen.length === 0) return { error: 'The stylist could not put together an outfit. Try again.' };
      if (anchorItem && !chosen.some((i) => i.id === anchorItem.id)) {
        return { error: 'The stylist failed to build around that piece — try once more.' };
      }
      if (structureProblem(chosen)) {
        return { error: 'The stylist composed an impossible combination twice in a row — click again for a fresh attempt.' };
      }
      if (repeatsSaved(chosen.map((i) => i.id))) {
        return {
          error: "Couldn't find a fresh combination — your saved outfits already cover these pieces well for this occasion. Try another occasion, add new items, or remove an old saved outfit.",
        };
      }
      lastSuggestedIds = chosen.map((i) => i.id);
      return { items: chosen, explanation: result.explanation, stylingTip: result.styling_tip };
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) {
        return { error: 'Your API key was rejected. Check it in Settings.' };
      }
      return { error: `The stylist ran into a problem: ${err.message}` };
    }
  });

  ipcMain.handle('feedback:add', (_event, feedback) => db.addOutfitFeedback(feedback));

  // ---- Saved outfits (every accepted suggestion) ----
  ipcMain.handle('outfits:saved', () =>
    db.getAcceptedOutfits().map((row) => ({
      id: row.id,
      occasion: row.occasion,
      weather: row.weather,
      created_at: row.created_at,
      // Resolve ids to full items; skip any item deleted since then.
      items: JSON.parse(row.item_ids).map((id) => db.getItem(id)).filter(Boolean),
    }))
  );
  ipcMain.handle('outfits:removeSaved', (_event, id) => db.deleteFeedback(id));

  // ---- Shopping advisor ----
  ipcMain.handle('shopping:latest', () => db.getLatestShoppingSuggestions());

  ipcMain.handle('shopping:suggest', async () => {
    const apiKey = settings.getApiKey();
    if (!apiKey) return { error: 'No API key set. Add one in Settings first.' };

    const profile = settings.getProfile();
    if (!profile.budget || !Number(profile.budget)) {
      return { error: 'Set your monthly shopping budget in Settings first.' };
    }

    const items = db.getItems();
    if (items.length < 5) {
      return { error: 'Add a few more items to your wardrobe first — the advisor needs to see what you own to find the gaps.' };
    }

    const nameById = Object.fromEntries(items.map((i) => [i.id, i.subcategory || i.category]));
    const feedback = db.getRecentFeedback(20).map((f) => ({
      verdict: f.verdict,
      occasion: f.occasion,
      items: JSON.parse(f.item_ids).map((id) => nameById[id]).filter(Boolean),
      comment: f.comment,
    }));

    const month = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });

    try {
      const result = await ai.suggestShopping(apiKey, {
        items, profile, feedback, month,
        budget: profile.budget, currency: profile.currency || 'USD',
      });
      db.saveShoppingSuggestions(month, `${profile.budget} ${profile.currency || 'USD'}`, result);
      return { month, budget: `${profile.budget} ${profile.currency || 'USD'}`, data: result };
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) {
        return { error: 'Your API key was rejected. Check it in Settings.' };
      }
      return { error: `The shopping advisor ran into a problem: ${err.message}` };
    }
  });

  // Opens a file picker, copies the chosen photo into our images folder,
  // and returns the new filename (which gets saved on the item).
  ipcMain.handle('image:pick', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Choose a photo',
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'] }],
      properties: ['openFile'],
    });
    if (canceled || filePaths.length === 0) return null;

    const ext = path.extname(filePaths[0]).toLowerCase();
    const filename = `item-${Date.now()}${ext}`;
    fs.copyFileSync(filePaths[0], path.join(imagesDir, filename));
    return filename;
  });

  createWindow();
  restartWatcher(); // resume watching if a folder was configured

  // macOS convention: clicking the dock icon reopens the window
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// Quit when all windows close (except on macOS, where apps stay in the dock)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
