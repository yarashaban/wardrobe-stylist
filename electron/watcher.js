// Watches a folder for new clothing photos. When one appears (or is already
// sitting there at startup), it calls onImage(filePath) after a short delay —
// the delay gives Finder time to finish copying the file.
const fs = require('fs');
const path = require('path');

const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];

let watcher = null;
const inFlight = new Set(); // files scheduled for processing
const failed = new Set();   // files that errored — skipped until restart

function isImage(name) {
  return IMAGE_EXTS.includes(path.extname(name).toLowerCase()) && !name.startsWith('.');
}

function stopWatching() {
  if (watcher) {
    watcher.close();
    watcher = null;
  }
  inFlight.clear();
  failed.clear();
}

function startWatching(folder, onImage) {
  stopWatching();
  if (!folder || !fs.existsSync(folder)) return false;

  const schedule = (filename) => {
    if (!isImage(filename) || inFlight.has(filename) || failed.has(filename)) return;
    inFlight.add(filename);
    setTimeout(async () => {
      const fullPath = path.join(folder, filename);
      try {
        // The file may already be gone (e.g. we moved it to Added/)
        if (fs.existsSync(fullPath)) await onImage(fullPath);
      } catch (err) {
        console.error(`Watch folder: could not process ${filename}:`, err.message);
        failed.add(filename); // don't retry-loop on a broken file
      } finally {
        inFlight.delete(filename);
      }
    }, 2000);
  };

  // Photos already in the folder (dropped while the app was closed)
  for (const name of fs.readdirSync(folder)) schedule(name);

  watcher = fs.watch(folder, (_event, filename) => {
    if (filename) schedule(filename);
  });
  return true;
}

module.exports = { startWatching, stopWatching };
