import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

// Builds search links for the user's shops, in her preferred order:
// The Outnet first, Net-a-Porter's sale section second, everything else third.
function shopLinks(query) {
  const q = encodeURIComponent(query);
  return [
    { label: 'The Outnet', url: `https://www.theoutnet.com/en-us/shop/search?term=${q}`, primary: true },
    { label: 'Net-a-Porter (sale)', url: `https://www.net-a-porter.com/en-us/shop/search?term=${encodeURIComponent(query + ' sale')}` },
    { label: 'Other shops', url: `https://www.google.com/search?tbm=shop&q=${q}` },
  ];
}

export default function Shopping() {
  const [latest, setLatest] = useState(null); // last saved suggestion set
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Show the most recent saved suggestions when the screen opens.
  useEffect(() => {
    window.api.getLatestShopping().then(setLatest);
  }, []);

  async function generate() {
    setLoading(true);
    setError('');
    const result = await window.api.suggestShopping();
    setLoading(false);
    if (result.error) {
      setError(result.error);
    } else {
      setLatest({ month: result.month, budget: result.budget, data: result.data });
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <header className="fade-up flex items-end justify-between">
        <div>
          <p className="kicker">The buying guide</p>
          <h2 className="mt-2 font-display text-5xl tracking-tight">Shopping</h2>
        </div>
        <Button onClick={generate} disabled={loading} className="text-xs uppercase tracking-[0.15em] px-6">
          {loading ? 'Thinking…' : latest ? 'Fresh suggestions' : "This month's picks"}
        </Button>
      </header>

      <p className="fade-up fade-up-1 mt-4 max-w-lg text-sm text-muted-foreground">
        One to three pieces a month, chosen to unlock the most new outfits from
        what you already own — within the budget set in Settings.
      </p>

      <div className="hairline mt-6" />

      {error && <p className="mt-6 text-sm text-destructive">{error}</p>}

      {!latest && !error && (
        <p className="fade-up fade-up-2 mt-16 font-display text-xl italic text-muted-foreground">
          No suggestions yet — ask for this month's picks.
        </p>
      )}

      {latest && (
        <div className="mt-8">
          <p className="kicker fade-up">
            {latest.month} — budget {latest.budget}
          </p>

          {latest.data.suggestions.map((s, index) => (
            <article
              key={index}
              className={`fade-up fade-up-${Math.min(index + 1, 4)} mt-6 border border-border bg-card p-7`}
            >
              <div className="flex items-baseline justify-between gap-6">
                <h3 className="font-display text-2xl leading-snug">{s.name}</h3>
                <Badge variant="secondary" className="shrink-0 rounded-full px-4 py-1 text-xs tracking-wide">
                  {s.estimated_price}
                </Badge>
              </div>
              <p className="kicker mt-2">{s.category} · {s.colors}</p>

              <p className="mt-4 text-[15px] leading-relaxed">{s.why}</p>
              <p className="mt-3 font-display text-sm italic text-muted-foreground">
                Pairs with {s.pairs_with}
              </p>

              <div className="mt-5 flex flex-wrap gap-2.5">
                {shopLinks(s.search_query).map((link) => (
                  <a
                    key={link.label}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className={
                      'border px-4 py-2 text-[11px] uppercase tracking-[0.15em] transition-colors duration-200 ' +
                      (link.primary
                        ? 'border-foreground bg-foreground text-background hover:bg-foreground/85'
                        : 'border-border bg-card hover:border-foreground')
                    }
                  >
                    {link.label} ↗
                  </a>
                ))}
              </div>
            </article>
          ))}

          <blockquote className="fade-up fade-up-3 mt-8 border-l-2 border-accent pl-5 font-display text-base italic text-muted-foreground">
            {latest.data.budget_note}
          </blockquote>
        </div>
      )}
    </div>
  );
}
