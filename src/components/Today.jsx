import React, { useEffect, useState } from 'react';
import ItemCard from './ItemCard.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// "casual" covers everyday wear, errands, and sport alike.
const OCCASIONS = ['casual', 'work', 'dinner out', 'formal event'];

export default function Today({ anchor, onClearAnchor }) {
  const [weather, setWeather] = useState(null);
  const [weatherError, setWeatherError] = useState('');
  const [occasion, setOccasion] = useState('casual');
  const [loading, setLoading] = useState(false);
  const [outfit, setOutfit] = useState(null); // { items, explanation, stylingTip }
  const [error, setError] = useState('');
  // 'idle' → suggestion shown; 'modifying' → comment box open; 'done' → verdict saved
  const [feedbackState, setFeedbackState] = useState('idle');
  const [modifyNote, setModifyNote] = useState('');

  // Fetch the weather once when the screen opens.
  useEffect(() => {
    window.api.getWeather().then((result) => {
      if (result.error) setWeatherError(result.error);
      else setWeather(result.weather);
    });
  }, []);

  async function suggest(note, previousItemIds) {
    setLoading(true);
    setError('');
    setFeedbackState('idle');
    const result = await window.api.suggestOutfit({
      weather,
      occasion,
      modifyNote: note || null,
      previousItemIds: previousItemIds || null,
      anchorItemId: anchor?.id || null,
    });
    setLoading(false);
    if (result.error) {
      setError(result.error);
      setOutfit(null);
    } else {
      setOutfit(result);
    }
  }

  const weatherSummary = weather
    ? `${weather.temperature}°C, ${weather.description}`
    : '';

  async function saveFeedback(verdict, comment) {
    await window.api.addFeedback({
      item_ids: outfit.items.map((i) => i.id),
      occasion,
      weather: weatherSummary,
      verdict,
      comment: comment || null,
    });
  }

  async function accept() {
    await saveFeedback('accepted');
    setFeedbackState('done');
  }

  async function reject() {
    await saveFeedback('rejected');
    // The stylist sees this rejection in feedback history on the next try.
    suggest();
  }

  async function submitModify(e) {
    e.preventDefault();
    if (!modifyNote.trim()) return;
    await saveFeedback('modified', modifyNote);
    const previousIds = outfit.items.map((i) => i.id);
    const note = modifyNote;
    setModifyNote('');
    suggest(note, previousIds);
  }

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric',
  });

  return (
    <div className="mx-auto max-w-4xl">
      {/* The spread's headline */}
      <header className="fade-up text-center">
        <p className="kicker">{today} — Amman</p>
        <h2 className="mt-3 font-display text-6xl tracking-tight">
          Today's <span className="italic">Look</span>
        </h2>
        {/* weather as the byline */}
        {weather && (
          <p className="mt-4 font-display text-base italic text-muted-foreground">
            {weather.description}, {weather.temperature}° — feels like {weather.feelsLike}°,
            high {weather.todayMax}° / low {weather.todayMin}°
            {weather.rainChance > 0 ? `, ${weather.rainChance}% chance of rain` : ''}
          </p>
        )}
        {weatherError && <p className="mt-4 text-sm text-destructive">{weatherError}</p>}
      </header>

      <div className="hairline mt-8" />

      {/* "Style around this piece" banner, when arriving from the Wardrobe */}
      {anchor && (
        <div className="fade-up mt-6 flex items-center justify-center gap-4">
          {anchor.image && (
            <img
              src={anchor.image.includes(':') ? anchor.image : `wardrobe://images/${anchor.image}`}
              alt=""
              className="size-12 border border-border object-cover"
            />
          )}
          <p className="font-display text-base italic">
            Building around — <span className="text-accent">{anchor.subcategory || anchor.category}</span>
          </p>
          <button
            onClick={onClearAnchor}
            title="Stop building around this piece"
            className="text-xs uppercase tracking-[0.15em] text-muted-foreground transition-colors hover:text-foreground"
          >
            ✕ clear
          </button>
        </div>
      )}

      {/* Occasion line + the call to action */}
      <div className="fade-up fade-up-1 mt-6 flex flex-col items-center gap-5">
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
          {OCCASIONS.map((o) => (
            <button
              key={o}
              onClick={() => setOccasion(o)}
              className={
                'text-[12px] uppercase tracking-[0.18em] transition-colors duration-200 ' +
                (occasion === o
                  ? 'border-b border-accent pb-0.5 text-foreground'
                  : 'text-muted-foreground hover:text-foreground')
              }
            >
              {o}
            </button>
          ))}
        </div>

        <Button
          onClick={() => suggest()}
          disabled={loading || !weather}
          className="px-10 py-5 text-xs uppercase tracking-[0.2em]"
        >
          {loading ? 'Styling…' : 'Style me for today'}
        </Button>
      </div>

      {error && <p className="mt-6 text-center text-sm text-destructive">{error}</p>}

      {/* ---- The spread ---- */}
      {outfit && !loading && (
        <article className="mt-12">
          {/* asymmetric grid: first piece runs large, like a lead photo */}
          <div className="fade-up grid grid-cols-2 items-end gap-x-8 gap-y-10 md:grid-cols-3">
            {outfit.items.map((item, index) => (
              <div key={item.id} className={index === 0 ? 'md:row-span-2 md:scale-[1.02]' : ''}>
                <ItemCard item={item} />
              </div>
            ))}
          </div>

          {/* the editor's note, as a pull quote */}
          <blockquote className="fade-up fade-up-2 mx-auto mt-12 max-w-xl border-l-2 border-accent pl-6">
            <p className="font-display text-xl italic leading-relaxed">
              “{outfit.explanation}”
            </p>
            <footer className="kicker mt-3">{outfit.stylingTip}</footer>
          </blockquote>

          {/* verdicts */}
          <div className="fade-up fade-up-3 mt-10 flex justify-center">
            {feedbackState === 'idle' && (
              <div className="flex gap-4">
                <Button onClick={accept} className="px-8 text-xs uppercase tracking-[0.18em]">
                  Wear it
                </Button>
                <Button variant="outline" onClick={() => setFeedbackState('modifying')} className="px-8 text-xs uppercase tracking-[0.18em]">
                  Modify
                </Button>
                <Button variant="ghost" onClick={reject} className="px-8 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  Not for me
                </Button>
              </div>
            )}

            {feedbackState === 'modifying' && (
              <form className="flex w-full max-w-xl gap-3" onSubmit={submitModify}>
                <Input
                  placeholder="What would you change? (e.g. something less formal on top)"
                  value={modifyNote}
                  onChange={(e) => setModifyNote(e.target.value)}
                  autoFocus
                />
                <Button type="submit" className="text-xs uppercase tracking-[0.15em]">Restyle</Button>
                <Button type="button" variant="ghost" onClick={() => setFeedbackState('idle')}>
                  Cancel
                </Button>
              </form>
            )}

            {feedbackState === 'done' && (
              <p className="font-display text-lg italic text-accent">
                Saved to your Saved Outfits — enjoy your day, you'll look great.
              </p>
            )}
          </div>
        </article>
      )}
    </div>
  );
}
