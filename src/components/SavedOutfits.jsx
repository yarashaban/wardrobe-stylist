import React, { useEffect, useState } from 'react';
import ItemCard from './ItemCard.jsx';
import { Button } from '@/components/ui/button';

// Every outfit you accepted in Today's Outfit, newest first — the lookbook.
export default function SavedOutfits() {
  const [outfits, setOutfits] = useState([]);

  // Re-fetch each time this tab opens, so newly accepted outfits appear.
  useEffect(() => {
    window.api.getSavedOutfits().then(setOutfits);
  }, []);

  async function remove(id) {
    await window.api.removeSavedOutfit(id);
    setOutfits(outfits.filter((outfit) => outfit.id !== id));
  }

  return (
    <div>
      <header className="fade-up">
        <p className="kicker">The lookbook</p>
        <h2 className="mt-2 font-display text-5xl tracking-tight">Saved Outfits</h2>
      </header>

      <div className="hairline mt-6" />

      {outfits.length === 0 ? (
        <p className="fade-up fade-up-1 mt-16 max-w-md font-display text-xl italic text-muted-foreground">
          Nothing saved yet — when you click “Wear it” on a suggestion in
          Today's Outfit, it's kept here so you can come back to it.
        </p>
      ) : (
        outfits.map((outfit, index) => (
          <article key={outfit.id} className={`fade-up fade-up-${Math.min(index + 1, 4)} mt-10`}>
            {/* date + occasion as an issue line */}
            <div className="flex items-baseline justify-between">
              <p className="font-display text-lg italic">
                {outfit.occasion}
                <span className="ml-3 text-sm not-italic text-muted-foreground">
                  {outfit.created_at?.slice(0, 10)}
                  {outfit.weather ? ` — ${outfit.weather}` : ''}
                </span>
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => remove(outfit.id)}
                className="text-xs uppercase tracking-[0.15em] text-muted-foreground"
              >
                ✕ remove
              </Button>
            </div>

            {outfit.items.length === 0 ? (
              <p className="mt-3 text-sm italic text-muted-foreground">
                All items in this outfit have since been deleted.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-3 gap-6 md:grid-cols-4 xl:grid-cols-5">
                {outfit.items.map((item) => (
                  <ItemCard key={item.id} item={item} />
                ))}
              </div>
            )}

            <div className="hairline mt-10" />
          </article>
        ))
      )}
    </div>
  );
}
