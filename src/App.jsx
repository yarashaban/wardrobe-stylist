import React, { useState } from 'react';
import Wardrobe from './components/Wardrobe.jsx';
import Today from './components/Today.jsx';
import SavedOutfits from './components/SavedOutfits.jsx';
import Shopping from './components/Shopping.jsx';
import Settings from './components/Settings.jsx';

const NAV = [
  { id: 'wardrobe', label: 'Wardrobe' },
  { id: 'today', label: "Today's Outfit" },
  { id: 'saved', label: 'Saved Outfits' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'settings', label: 'Settings' },
];

export default function App() {
  const [screen, setScreen] = useState('wardrobe');
  // "Style around this piece": set from the Wardrobe, consumed by Today's Outfit.
  const [anchorItem, setAnchorItem] = useState(null);

  function styleItem(item) {
    setAnchorItem(item);
    setScreen('today');
  }

  return (
    <div className="flex h-screen">
      {/* The masthead: a charcoal spine, like the edge of a magazine */}
      <aside className="flex w-60 shrink-0 flex-col bg-foreground px-7 py-9 text-background">
        <h1 className="font-display text-3xl italic tracking-tight">Stylist</h1>
        <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.3em] text-background/50">
          Personal atelier
        </p>

        <nav className="mt-12 flex flex-col gap-1">
          {NAV.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setScreen(id)}
              className={
                'group relative px-0 py-2.5 text-left text-[12px] font-medium uppercase tracking-[0.2em] transition-colors duration-200 ' +
                (screen === id
                  ? 'text-background'
                  : 'text-background/45 hover:text-background/80')
              }
            >
              {/* camel tick marks the open page */}
              <span
                className={
                  'absolute -left-7 top-1/2 h-px w-4 -translate-y-1/2 bg-accent transition-all duration-300 ' +
                  (screen === id ? 'opacity-100' : 'w-0 opacity-0')
                }
              />
              {label}
            </button>
          ))}
        </nav>

        <p className="mt-auto font-display text-xs italic text-background/35">
          dress like it's deliberate
        </p>
      </aside>

      {/* The page */}
      <main className="flex-1 overflow-y-auto px-12 py-10">
        {screen === 'wardrobe' && <Wardrobe onStyleItem={styleItem} />}
        {screen === 'today' && (
          <Today anchor={anchorItem} onClearAnchor={() => setAnchorItem(null)} />
        )}
        {screen === 'saved' && <SavedOutfits />}
        {screen === 'shopping' && <Shopping />}
        {screen === 'settings' && <Settings />}
      </main>
    </div>
  );
}
