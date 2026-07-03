import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

const CATEGORIES = ['top', 'bottom', 'dress', 'shoes', 'outerwear', 'accessory'];
const PATTERNS = ['solid', 'striped', 'plaid', 'floral', 'graphic', 'other'];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

const EMPTY = {
  image: null,
  category: 'top',
  subcategory: '',
  colors: '',
  pattern: 'solid',
  warmth: 3,
  formality: 3,
  seasons: 'spring,summer,autumn,winter',
  fabric: '',
  notes: '',
};

const labelClass = 'kicker block mb-1.5';
const selectClass =
  'w-full h-9 border border-input bg-card px-3 text-sm rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:border-ring';

// The add/edit form, shown as a modal. `initial` is null for a new item,
// or the existing item when editing.
export default function ItemForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial ? { ...initial } : EMPTY);
  const [tagging, setTagging] = useState(false); // true while Claude analyzes the photo
  const [tagError, setTagError] = useState('');

  // Update one field of the form, keeping the rest unchanged.
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  // Seasons are stored as comma-separated text ("spring,summer"),
  // but edited as checkboxes — these two helpers convert back and forth.
  const seasonList = (form.seasons || '').split(',').filter(Boolean);
  function toggleSeason(season) {
    const next = seasonList.includes(season)
      ? seasonList.filter((s) => s !== season)
      : [...seasonList, season];
    setForm({ ...form, seasons: next.join(',') });
  }

  async function pickImage() {
    const filename = await window.api.pickImage(); // opens the OS file dialog
    if (!filename) return;
    setForm({ ...form, image: filename });
    setTagError('');

    // If an API key is set, ask Claude to pre-fill the attributes.
    // The result only fills the form — nothing is saved until you click Save.
    if (await window.api.hasApiKey()) {
      setTagging(true);
      const result = await window.api.tagImage(filename);
      setTagging(false);
      if (result.error) {
        setTagError(result.error);
      } else {
        const t = result.tags;
        setForm((prev) => ({
          ...prev,
          image: filename,
          category: t.category,
          subcategory: t.subcategory,
          colors: t.colors,
          pattern: t.pattern,
          warmth: t.warmth,
          formality: t.formality,
          seasons: t.seasons.join(','),
          fabric: t.fabric,
        }));
      }
    }
  }

  function submit(e) {
    e.preventDefault(); // stop the form from reloading the page
    onSave({
      ...form,
      warmth: Number(form.warmth),
      formality: Number(form.formality),
    });
  }

  return (
    <div
      className="fixed inset-0 z-10 flex items-center justify-center bg-foreground/40 p-6 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      {/* stopPropagation so clicking inside the form doesn't close it */}
      <form
        className="fade-up max-h-[90vh] w-[600px] max-w-full overflow-y-auto border border-border bg-card p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <p className="kicker">{initial ? 'Revisions' : 'New acquisition'}</p>
        <h3 className="mt-1 font-display text-3xl">{initial ? 'Edit item' : 'Add item'}</h3>
        <div className="hairline mt-4 mb-6" />

        <div className="mb-6 flex items-center gap-4">
          <Button type="button" variant="outline" onClick={pickImage} disabled={tagging}>
            {form.image ? 'Change photo' : 'Upload photo'}
          </Button>
          {form.image && (
            <img
              className="size-16 border border-border object-cover"
              src={form.image.includes(':') ? form.image : `wardrobe://images/${form.image}`}
              alt=""
            />
          )}
          {tagging && (
            <span className="font-display text-sm italic text-accent">Analyzing photo…</span>
          )}
        </div>
        {tagError && <p className="mb-4 text-sm text-destructive">{tagError}</p>}

        <div className="grid grid-cols-2 gap-x-5 gap-y-5">
          <label>
            <span className={labelClass}>Category</span>
            <select className={selectClass} value={form.category} onChange={set('category')}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>

          <label>
            <span className={labelClass}>Subcategory</span>
            <Input placeholder="e.g. t-shirt, blazer" value={form.subcategory || ''} onChange={set('subcategory')} />
          </label>

          <label>
            <span className={labelClass}>Colours</span>
            <Input placeholder="e.g. navy, white" value={form.colors || ''} onChange={set('colors')} />
          </label>

          <label>
            <span className={labelClass}>Pattern</span>
            <select className={selectClass} value={form.pattern || 'solid'} onChange={set('pattern')}>
              {PATTERNS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>

          <label>
            <span className={labelClass}>Warmth — {form.warmth} of 5</span>
            <input className="w-full" type="range" min="1" max="5" value={form.warmth} onChange={set('warmth')} />
          </label>

          <label>
            <span className={labelClass}>Formality — {form.formality} of 5</span>
            <input className="w-full" type="range" min="1" max="5" value={form.formality} onChange={set('formality')} />
          </label>

          <label>
            <span className={labelClass}>Fabric</span>
            <Input placeholder="e.g. cotton, wool, linen" value={form.fabric || ''} onChange={set('fabric')} />
          </label>

          <div>
            <span className={labelClass}>Seasons</span>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1.5">
              {SEASONS.map((s) => (
                <label key={s} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    className="accent-(--accent)"
                    checked={seasonList.includes(s)}
                    onChange={() => toggleSeason(s)}
                  />
                  {s}
                </label>
              ))}
            </div>
          </div>
        </div>

        <label className="mt-5 block">
          <span className={labelClass}>Notes</span>
          <Textarea rows="2" placeholder="Anything else worth remembering" value={form.notes || ''} onChange={set('notes')} />
        </label>

        <div className="mt-7 flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button type="submit" className="px-8 uppercase text-xs tracking-[0.15em]">Save</Button>
        </div>
      </form>
    </div>
  );
}
