// AI auto-tagging: sends a clothing photo to Claude (vision) and gets back
// the item attributes as guaranteed-valid JSON via structured outputs.
const fs = require('fs');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');

const MEDIA_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

// The JSON shape we force Claude's answer into. It mirrors the form fields,
// so the renderer can drop the result straight into the item form.
const TAG_SCHEMA = {
  type: 'object',
  properties: {
    category: {
      type: 'string',
      enum: ['top', 'bottom', 'dress', 'shoes', 'outerwear', 'accessory'],
    },
    subcategory: {
      type: 'string',
      description: 'Specific garment type, e.g. "t-shirt", "blazer", "ankle boots"',
    },
    colors: {
      type: 'string',
      description: 'Main colors, comma-separated, most dominant first, e.g. "navy, white"',
    },
    pattern: {
      type: 'string',
      enum: ['solid', 'striped', 'plaid', 'floral', 'graphic', 'other'],
    },
    warmth: {
      type: 'integer',
      enum: [1, 2, 3, 4, 5],
      description: '1 = very light (linen tank top), 5 = very warm (winter coat)',
    },
    formality: {
      type: 'integer',
      enum: [1, 2, 3, 4, 5],
      description: '1 = very casual (gym wear), 5 = very formal (evening/business formal)',
    },
    seasons: {
      type: 'array',
      items: { type: 'string', enum: ['spring', 'summer', 'autumn', 'winter'] },
      description: 'All seasons this piece suits in a hot-summer, cool-winter climate like Amman, Jordan',
    },
    fabric: {
      type: 'string',
      description: 'Best guess at the main fabric, e.g. "cotton", "denim", "wool", "leather"',
    },
  },
  required: ['category', 'subcategory', 'colors', 'pattern', 'warmth', 'formality', 'seasons', 'fabric'],
  additionalProperties: false,
};

async function tagImage(apiKey, imagePath) {
  const mediaType = MEDIA_TYPES[path.extname(imagePath).toLowerCase()];
  if (!mediaType) {
    throw new Error('This photo format is not supported for AI tagging — use JPG, PNG, GIF, or WebP.');
  }

  const imageData = fs.readFileSync(imagePath).toString('base64');
  const client = new Anthropic({ apiKey });

  const response = await client.messages.create({
    model: 'claude-opus-4-8',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: imageData } },
          {
            type: 'text',
            text: 'You are a wardrobe cataloguing assistant. Analyze the clothing item in this photo and fill in its attributes. If multiple items are visible, describe the most prominent one.',
          },
        ],
      },
    ],
    // Structured outputs: the API guarantees the response matches TAG_SCHEMA,
    // so JSON.parse below cannot get malformed data.
    output_config: { format: { type: 'json_schema', schema: TAG_SCHEMA } },
  });

  const text = response.content.find((block) => block.type === 'text')?.text;
  return JSON.parse(text);
}

// The JSON shape for outfit suggestions: which items, and why they work.
const OUTFIT_SCHEMA = {
  type: 'object',
  properties: {
    item_ids: {
      type: 'array',
      items: { type: 'integer' },
      description: 'IDs of the chosen items, taken only from the provided wardrobe',
    },
    explanation: {
      type: 'string',
      description: '2-4 sentences: why this outfit works for the weather and occasion',
    },
    styling_tip: {
      type: 'string',
      description: 'One short, practical styling tip for wearing this outfit',
    },
  },
  required: ['item_ids', 'explanation', 'styling_tip'],
  additionalProperties: false,
};

async function suggestOutfit(apiKey, { items, weather, occasion, profile, feedback, modifyNote, previousItemIds, previousSuggestion, savedOutfits, anchorItem, strictNote }) {
  // Send only the fields the stylist needs — keeps the request small.
  const wardrobe = items.map((i) => ({
    id: i.id,
    category: i.category,
    subcategory: i.subcategory,
    colors: i.colors,
    pattern: i.pattern,
    warmth: i.warmth,
    formality: i.formality,
    seasons: i.seasons,
    fabric: i.fabric,
    notes: i.notes,
  }));

  let prompt = `You are a sharp, encouraging personal stylist. Suggest one outfit for today from the user's wardrobe.

TODAY'S WEATHER (Amman, Jordan): ${weather.description}, currently ${weather.temperature}°C (feels like ${weather.feelsLike}°C), high ${weather.todayMax}°C / low ${weather.todayMin}°C, ${weather.rainChance}% chance of rain, wind ${weather.windKmh} km/h.

OCCASION: ${occasion}

WARDROBE (choose items ONLY from this list, by id):
${JSON.stringify(wardrobe)}

RULES:
- A complete outfit is one top + one bottom + shoes, OR one dress + shoes.
- PHYSICAL IMPOSSIBILITIES — never break these: never two bottoms (trousers and a skirt cannot be worn together), never two pairs of shoes, never two tops, never two dresses, never a dress combined with a separate top or bottom. At most ONE item per category, plus at most one accessory.
- A blazer or similar structured jacket may serve AS the top itself, worn directly with a bottom — blazers are not restricted to being outerwear layered over another top. Treat "blazer + trousers + shoes" as a complete outfit when it suits the occasion.
- Add outerwear if it's cold (below ~15°C), windy, or likely to rain.
- Optionally add one accessory if it elevates the look.
- Match warmth to the temperature and formality to the occasion (1 = very casual, 5 = very formal).
- Use Sanzo Wada's "A Dictionary of Color Combinations" as a generative reference: actively draw on its palettes to propose color pairings the user hasn't worn together yet, the way the book pairs a muted or earthy base with one unexpected accent (2-4 colors per outfit). Don't just validate safe combinations — surface new ones from the wardrobe.
- When the colors are the star of the outfit, evoke the palette in your explanation (e.g. "the burnt sienna against celadon and ivory feels quietly bold").
- Suggest bold but wearable combinations — be a stylist, not a safe-picker.`;

  if (anchorItem) {
    prompt += `\n\nBUILD AROUND THIS PIECE: the user has chosen to wear their "${anchorItem.name}" (item id ${anchorItem.id}).
HARD RULE: the outfit MUST include item id ${anchorItem.id}. Choose every other piece to flatter it — colors that harmonize with it, warmth and formality that still suit the weather and occasion. In your explanation, focus on why the supporting pieces serve the chosen one.`;
  }

  // The user's own description of their taste outranks everything else.
  const hasProfile = profile && Object.values(profile).some((v) => v && v.trim());
  if (hasProfile) {
    prompt += `\n\nSTYLE PROFILE — the user's own words. This is their explicitly stated taste; it outranks the feedback history and the color-pairing guidance above. Never suggest something that contradicts it:`;
    if (profile.description?.trim()) prompt += `\n- How they describe their style: ${profile.description.trim()}`;
    if (profile.favoriteColors?.trim()) prompt += `\n- Colors they love wearing: ${profile.favoriteColors.trim()}`;
    if (profile.avoidColors?.trim()) prompt += `\n- Colors to avoid: ${profile.avoidColors.trim()}`;
    if (profile.notes?.trim()) prompt += `\n- Other preferences and no-gos: ${profile.notes.trim()}`;
  }

  if (feedback && feedback.length > 0) {
    prompt += `\n\nPAST FEEDBACK from the user on previous suggestions:
${JSON.stringify(feedback)}

LEARN THE USER'S STYLE from this feedback before choosing:
- Look for patterns across accepted outfits (recurring colors, formality level, silhouettes, specific items) and lean into them.
- Treat rejected outfits as signals about what to avoid — identify what they have in common.
- Comments on "modified" verdicts are the most direct style statements the user makes; weigh them heavily.
- Balance learned taste with discovery: mostly play to their style, but use the Wada palettes to stretch it one notch, not to ignore it.`;
  }

  if (modifyNote) {
    prompt += `\n\nThe user wants you to MODIFY your previous suggestion (item ids ${JSON.stringify(previousItemIds)}). Their request: "${modifyNote}". Keep what works, change what they asked for.`;
  } else if (previousSuggestion && previousSuggestion.length > 0) {
    // Variety guarantee: the user just saw this outfit — show them something new.
    prompt += `\n\nYOUR PREVIOUS SUGGESTION was: ${JSON.stringify(previousSuggestion)}
HARD RULE: the new outfit may keep AT MOST ONE item from that list — every other item must be different. Build a genuinely new look, not a variation.`;
  }

  if (savedOutfits && savedOutfits.length > 0) {
    // The lookbook is a "do not repeat" list: only offer new combinations.
    prompt += `\n\nSAVED OUTFITS — combinations the user has already approved and saved:
${JSON.stringify(savedOutfits)}
HARD RULE: never suggest one of these combinations again, nor a trivial variation of one (the same combination plus or minus a single accessory). Today's look must be a combination that does not appear in this list.`;
  }

  if (strictNote) {
    prompt += `\n\nYour previous attempt was rejected because ${strictNote} Fixing this is mandatory this time.`;
  }

  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: 'claude-opus-4-8',
    max_tokens: 2048,
    messages: [{ role: 'user', content: prompt }],
    output_config: { format: { type: 'json_schema', schema: OUTFIT_SCHEMA } },
  });

  const text = response.content.find((block) => block.type === 'text')?.text;
  return JSON.parse(text);
}

// The JSON shape for monthly shopping suggestions.
const SHOPPING_SCHEMA = {
  type: 'object',
  properties: {
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'The item to buy, e.g. "Wide-leg cream linen trousers"' },
          category: {
            type: 'string',
            enum: ['top', 'bottom', 'dress', 'shoes', 'outerwear', 'accessory'],
          },
          colors: { type: 'string', description: 'Comma-separated colors to look for' },
          estimated_price: { type: 'string', description: 'Realistic price range in the given currency, e.g. "60-90 USD"' },
          why: { type: 'string', description: 'The wardrobe gap this fills and why it unlocks the most new outfits' },
          pairs_with: { type: 'string', description: 'Specific existing wardrobe items this combines with, by name' },
          search_query: { type: 'string', description: 'Short query for a shop search box, e.g. "wide leg linen trousers cream"' },
        },
        required: ['name', 'category', 'colors', 'estimated_price', 'why', 'pairs_with', 'search_query'],
        additionalProperties: false,
      },
    },
    budget_note: {
      type: 'string',
      description: 'One or two sentences on how the picks fit the monthly budget and where to shop for them',
    },
  },
  required: ['suggestions', 'budget_note'],
  additionalProperties: false,
};

async function suggestShopping(apiKey, { items, profile, feedback, month, budget, currency }) {
  const wardrobe = items.map((i) => ({
    category: i.category,
    subcategory: i.subcategory,
    colors: i.colors,
    pattern: i.pattern,
    warmth: i.warmth,
    formality: i.formality,
    seasons: i.seasons,
    fabric: i.fabric,
  }));

  let prompt = `You are a personal stylist and shopping advisor. Recommend this month's wardrobe purchases.

CURRENT WARDROBE:
${JSON.stringify(wardrobe)}

CONTEXT: It is ${month}. The user lives in Amman, Jordan (hot dry summers, cool wet winters) — consider the season ahead.

MONTHLY BUDGET: ${budget} ${currency} total, across ALL suggestions combined. Stay within it.`;

  const hasProfile = profile && ['description', 'favoriteColors', 'avoidColors', 'notes'].some((k) => profile[k]?.trim());
  if (hasProfile) {
    prompt += `\n\nSTYLE PROFILE (the user's stated taste — never contradict it):`;
    if (profile.description?.trim()) prompt += `\n- Style: ${profile.description.trim()}`;
    if (profile.favoriteColors?.trim()) prompt += `\n- Loves wearing: ${profile.favoriteColors.trim()}`;
    if (profile.avoidColors?.trim()) prompt += `\n- Avoids: ${profile.avoidColors.trim()}`;
    if (profile.notes?.trim()) prompt += `\n- Other: ${profile.notes.trim()}`;
  }

  if (feedback && feedback.length > 0) {
    prompt += `\n\nRECENT OUTFIT FEEDBACK (their revealed taste — learn from accepts/rejects/comments):\n${JSON.stringify(feedback)}`;
  }

  prompt += `

TASK: Suggest 1 to 3 items to buy this month, chosen to unlock the MOST new outfit combinations.
- First identify the wardrobe's bottleneck: which single missing piece would let the most existing items combine in new ways?
- Each suggestion must pair with at least 3 existing wardrobe items — name them in pairs_with.
- Color choices should harmonize with the existing wardrobe, in the spirit of Sanzo Wada's "A Dictionary of Color Combinations".
- Estimated prices must be realistic for discounted designer / contemporary brands, and the total must fit the budget.
- WHERE TO SHOP (mention in budget_note): the user shops primarily at The Outnet (theoutnet.com); Net-a-Porter (net-a-porter.com) only when it is running a sale; other websites after those.
- Quality over quantity: one excellent piece beats three mediocre ones. Suggest fewer items if the budget is tight.`;

  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: 'claude-opus-4-8',
    max_tokens: 3000,
    messages: [{ role: 'user', content: prompt }],
    output_config: { format: { type: 'json_schema', schema: SHOPPING_SCHEMA } },
  });

  const text = response.content.find((block) => block.type === 'text')?.text;
  return JSON.parse(text);
}

module.exports = { tagImage, suggestOutfit, suggestShopping };
