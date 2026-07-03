// All database code lives here. The main process calls these functions;
// the React app never touches the database directly.
const Database = require('better-sqlite3');
const path = require('path');

// Bump this whenever the table shape changes. During early development we
// simply drop and recreate the tables on a version mismatch. Once the app
// holds real data, this becomes a proper migration instead.
const SCHEMA_VERSION = 2;

let db;

function initDatabase(userDataPath) {
  db = new Database(path.join(userDataPath, 'wardrobe.db'));
  db.pragma('journal_mode = WAL'); // faster, safer writes

  if (db.pragma('user_version', { simple: true }) !== SCHEMA_VERSION) {
    db.exec(`
      DROP TABLE IF EXISTS outfit_items;
      DROP TABLE IF EXISTS outfits;
      DROP TABLE IF EXISTS items;
    `);
    db.pragma(`user_version = ${SCHEMA_VERSION}`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      image TEXT,                   -- photo filename inside the images folder
      category TEXT NOT NULL,       -- top | bottom | dress | shoes | outerwear | accessory
      subcategory TEXT,             -- e.g. "t-shirt", "blazer", "ankle boots"
      colors TEXT,                  -- comma-separated, e.g. "navy, white"
      pattern TEXT,                 -- solid | striped | plaid | floral | graphic | other
      warmth INTEGER DEFAULT 3,     -- 1 (very light) … 5 (very warm)
      formality INTEGER DEFAULT 3,  -- 1 (very casual) … 5 (very formal)
      seasons TEXT,                 -- comma-separated, e.g. "spring,summer"
      fabric TEXT,                  -- e.g. "cotton", "wool", "linen"
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Migration: the love_rating column was removed (all items are loved!).
  // Dropping a column keeps every row's data intact — this is not a wipe.
  const hasLoveRating = db
    .prepare("SELECT 1 FROM pragma_table_info('items') WHERE name = 'love_rating'")
    .get();
  if (hasLoveRating) db.exec('ALTER TABLE items DROP COLUMN love_rating');

  // Additive table — created if missing, never wipes existing data.
  // Records your verdict on each AI outfit suggestion so future
  // suggestions can learn from what you accepted or rejected.
  db.exec(`
    CREATE TABLE IF NOT EXISTS outfit_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_ids TEXT NOT NULL,   -- JSON array of suggested item ids
      occasion TEXT,
      weather TEXT,             -- short summary, e.g. "31°C, clear sky"
      verdict TEXT NOT NULL,    -- accepted | rejected | modified
      comment TEXT,             -- what you'd change (for "modified")
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Additive table — monthly shopping suggestion sets, one row per generation.
  db.exec(`
    CREATE TABLE IF NOT EXISTS shopping_suggestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      month TEXT NOT NULL,      -- e.g. "June 2026"
      budget TEXT,              -- e.g. "150 USD"
      data TEXT NOT NULL,       -- JSON: { suggestions: [...], budget_note }
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

function getItems() {
  return db.prepare('SELECT * FROM items ORDER BY created_at DESC').all();
}

function getItem(id) {
  return db.prepare('SELECT * FROM items WHERE id = ?').get(id);
}

function addItem(item) {
  const result = db
    .prepare(`
      INSERT INTO items
        (image, category, subcategory, colors, pattern, warmth, formality, seasons, fabric, notes)
      VALUES
        (@image, @category, @subcategory, @colors, @pattern, @warmth, @formality, @seasons, @fabric, @notes)
    `)
    .run(item);
  return getItem(result.lastInsertRowid);
}

function updateItem(id, item) {
  db.prepare(`
    UPDATE items SET
      image = @image, category = @category, subcategory = @subcategory,
      colors = @colors, pattern = @pattern, warmth = @warmth,
      formality = @formality, seasons = @seasons, fabric = @fabric,
      notes = @notes
    WHERE id = @id
  `).run({ ...item, id });
  return getItem(id);
}

function deleteItem(id) {
  db.prepare('DELETE FROM items WHERE id = ?').run(id);
}

// ---------- Outfit feedback ----------

function addOutfitFeedback({ item_ids, occasion, weather, verdict, comment }) {
  db.prepare(`
    INSERT INTO outfit_feedback (item_ids, occasion, weather, verdict, comment)
    VALUES (?, ?, ?, ?, ?)
  `).run(JSON.stringify(item_ids), occasion, weather, verdict, comment || null);
}

function getRecentFeedback(limit = 10) {
  return db
    .prepare('SELECT * FROM outfit_feedback ORDER BY id DESC LIMIT ?')
    .all(limit);
}

// Accepted outfits double as the user's saved looks.
function getAcceptedOutfits() {
  return db
    .prepare("SELECT * FROM outfit_feedback WHERE verdict = 'accepted' ORDER BY id DESC")
    .all();
}

function deleteFeedback(id) {
  db.prepare('DELETE FROM outfit_feedback WHERE id = ?').run(id);
}

// ---------- Shopping suggestions ----------

function saveShoppingSuggestions(month, budget, data) {
  db.prepare('INSERT INTO shopping_suggestions (month, budget, data) VALUES (?, ?, ?)')
    .run(month, budget, JSON.stringify(data));
}

function getLatestShoppingSuggestions() {
  const row = db.prepare('SELECT * FROM shopping_suggestions ORDER BY id DESC LIMIT 1').get();
  return row ? { ...row, data: JSON.parse(row.data) } : null;
}

module.exports = {
  initDatabase,
  getItems,
  getItem,
  addItem,
  updateItem,
  deleteItem,
  addOutfitFeedback,
  getRecentFeedback,
  getAcceptedOutfits,
  deleteFeedback,
  saveShoppingSuggestions,
  getLatestShoppingSuggestions,
};
