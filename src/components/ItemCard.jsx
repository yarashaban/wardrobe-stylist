import React from 'react';
import { Button } from '@/components/ui/button';

// One clothing item as an editorial photo card: large image, caption below,
// like a catalogue plate. Edit/delete only appear where the screen provides
// them (the Wardrobe).
export default function ItemCard({ item, onStyle, onEdit, onDelete }) {
  return (
    <figure className="group relative">
      <div className="overflow-hidden bg-secondary">
        {item.image ? (
          <img
            src={item.image.includes(':') ? item.image : `wardrobe://images/${item.image}`}
            alt={item.subcategory || item.category}
            className="aspect-[4/5] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex aspect-[4/5] w-full items-center justify-center font-display text-5xl italic text-muted-foreground/40">
            {(item.subcategory || item.category).charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      <figcaption className="pt-3">
        <p className="font-display text-base leading-snug">
          {item.subcategory || item.category}
        </p>
        <p className="kicker mt-1">
          {item.colors || 'no colour'} · {item.category}
        </p>
        <p className="mt-0.5 text-[11px] tracking-wide text-muted-foreground">
          warmth {item.warmth}/5 — formality {item.formality}/5
        </p>
      </figcaption>

      {(onStyle || onEdit || onDelete) && (
        <div className="absolute right-2 top-2 flex gap-1.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          {onStyle && (
            <Button size="icon" variant="secondary" className="size-8 rounded-full shadow-sm" title="Style an outfit around this" onClick={onStyle}>
              ✨
            </Button>
          )}
          {onEdit && (
            <Button size="icon" variant="secondary" className="size-8 rounded-full shadow-sm" title="Edit" onClick={onEdit}>
              ✏️
            </Button>
          )}
          {onDelete && (
            <Button size="icon" variant="secondary" className="size-8 rounded-full shadow-sm" title="Delete" onClick={onDelete}>
              ✕
            </Button>
          )}
        </div>
      )}
    </figure>
  );
}
