// Browser-preview stand-in for the Electron bridge.
// In the real app, preload.js defines window.api before React loads, so this
// file does nothing. In a plain browser (design previews), it supplies sample
// data so every screen can render.
if (!window.api) {
  const swatch = (bg, emoji) =>
    'data:image/svg+xml,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500">
        <rect width="400" height="500" fill="${bg}"/>
        <text x="200" y="270" font-size="120" text-anchor="middle">${emoji}</text>
      </svg>`
    );

  const items = [
    { id: 1, image: swatch('#ece5d8', '👔'), category: 'top', subcategory: 'linen shirt', colors: 'ivory', pattern: 'solid', warmth: 2, formality: 3, seasons: 'spring,summer', fabric: 'linen', notes: '' },
    { id: 2, image: swatch('#c9a87c', '👖'), category: 'bottom', subcategory: 'wide-leg trousers', colors: 'camel', pattern: 'solid', warmth: 3, formality: 4, seasons: 'spring,autumn', fabric: 'wool blend', notes: '' },
    { id: 3, image: swatch('#3a352f', '🧥'), category: 'outerwear', subcategory: 'relaxed blazer', colors: 'charcoal', pattern: 'solid', warmth: 3, formality: 4, seasons: 'autumn,winter,spring', fabric: 'wool', notes: '' },
    { id: 4, image: swatch('#b3543e', '👗'), category: 'dress', subcategory: 'midi slip dress', colors: 'rust', pattern: 'solid', warmth: 2, formality: 4, seasons: 'summer', fabric: 'silk', notes: '' },
    { id: 5, image: swatch('#ddd3c0', '👟'), category: 'shoes', subcategory: 'leather sandals', colors: 'tan', pattern: 'solid', warmth: 1, formality: 2, seasons: 'summer', fabric: 'leather', notes: '' },
    { id: 6, image: swatch('#7d8471', '🧣'), category: 'accessory', subcategory: 'silk scarf', colors: 'sage, cream', pattern: 'floral', warmth: 1, formality: 3, seasons: 'spring,summer,autumn', fabric: 'silk', notes: '' },
  ];

  const outfit = [items[0], items[1], items[4]];

  window.api = {
    getItems: async () => items,
    addItem: async (item) => ({ ...item, id: Date.now() }),
    updateItem: async (id, item) => ({ ...item, id }),
    deleteItem: async () => {},
    pickImage: async () => null,
    hasApiKey: async () => true,
    setApiKey: async () => {},
    clearApiKey: async () => {},
    tagImage: async () => ({ error: 'Preview mode' }),
    getProfile: async () => ({ description: 'Relaxed but put-together.', favoriteColors: 'cream, camel, rust', avoidColors: 'neon', notes: '', budget: '150', currency: 'USD', watchFolder: '' }),
    setProfile: async () => {},
    getWeather: async () => ({ weather: { city: 'Amman', temperature: 24, feelsLike: 23, description: 'clear sky', windKmh: 12, todayMax: 30, todayMin: 19, rainChance: 0 } }),
    suggestOutfit: async () => ({
      items: outfit,
      explanation: 'The ivory linen against camel is quietly luxurious — breathable for a clear 24° day, and the tan sandals keep the line unbroken from waist to floor.',
      stylingTip: 'Roll the shirt cuffs twice and leave the collar relaxed.',
    }),
    addFeedback: async () => {},
    getSavedOutfits: async () => [
      { id: 1, occasion: 'work', weather: '26°C, clear sky', created_at: '2026-06-10 08:12:00', items: [items[2], items[1], items[4]] },
    ],
    removeSavedOutfit: async () => {},
    suggestShopping: async () => ({ error: 'Preview mode' }),
    getLatestShopping: async () => ({
      month: 'June 2026', budget: '150 USD',
      data: {
        suggestions: [
          { name: 'Cream wide-leg linen trousers', category: 'bottom', colors: 'cream', estimated_price: '70–90 USD', why: 'Your tops outnumber your bottoms three to one — this single piece pairs with nearly all of them.', pairs_with: 'linen shirt, relaxed blazer, silk scarf', search_query: 'wide leg linen trousers cream' },
        ],
        budget_note: 'One excellent piece this month — check The Outnet first.',
      },
    }),
    getWatchStatus: async () => ({ folder: '~/Pictures/Wardrobe Inbox', active: true, hasKey: true }),
    chooseWatchFolder: async () => null,
    disableWatchFolder: async () => {},
    onItemAdded: () => () => {},
  };
}
