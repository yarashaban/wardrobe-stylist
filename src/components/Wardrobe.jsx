import React, { useEffect, useState } from 'react';
import ItemCard from './ItemCard.jsx';
import ItemForm from './ItemForm.jsx';
import { Button } from '@/components/ui/button';

const CATEGORIES = ['top', 'bottom', 'dress', 'shoes', 'outerwear', 'accessory'];

export default function Wardrobe({ onStyleItem }) {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  // null = form closed, 'new' = adding, otherwise the item being edited
  const [editing, setEditing] = useState(null);

  // Load all wardrobe items from the database when the screen opens,
  // and listen for items arriving from the watch folder while we're open.
  useEffect(() => {
    window.api.getItems().then(setItems);
    const unsubscribe = window.api.onItemAdded((item) => {
      setItems((prev) => [item, ...prev]);
    });
    return unsubscribe; // stop listening when the screen closes
  }, []);

  async function saveItem(values) {
    if (editing === 'new') {
      const saved = await window.api.addItem(values);
      setItems([saved, ...items]);
    } else {
      const saved = await window.api.updateItem(editing.id, values);
      setItems(items.map((item) => (item.id === saved.id ? saved : item)));
    }
    setEditing(null);
  }

  async function deleteItem(id) {
    await window.api.deleteItem(id);
    setItems(items.filter((item) => item.id !== id));
  }

  const visible = filter === 'all' ? items : items.filter((i) => i.category === filter);

  return (
    <div>
      {/* Page masthead */}
      <header className="fade-up flex items-end justify-between">
        <div>
          <p className="kicker">The collection</p>
          <h2 className="mt-2 font-display text-5xl tracking-tight">Wardrobe</h2>
        </div>
        <Button onClick={() => setEditing('new')} className="tracking-[0.15em] uppercase text-xs px-6">
          + Add item
        </Button>
      </header>

      <div className="hairline mt-6" />

      {/* Category index, like a magazine contents line */}
      <div className="fade-up fade-up-1 mt-5 flex flex-wrap gap-x-7 gap-y-2">
        {['all', ...CATEGORIES].map((c) => (
          <button
            key={c}
            onClick={() => setFilter(c)}
            className={
              'text-[12px] uppercase tracking-[0.18em] transition-colors duration-200 ' +
              (filter === c
                ? 'border-b border-accent pb-0.5 text-foreground'
                : 'text-muted-foreground hover:text-foreground')
            }
          >
            {c}
          </button>
        ))}
      </div>

      {/* The plates */}
      {visible.length === 0 ? (
        <p className="fade-up fade-up-2 mt-16 font-display text-xl italic text-muted-foreground">
          Nothing here yet — add your first piece.
        </p>
      ) : (
        <div className="fade-up fade-up-2 mt-10 grid grid-cols-2 gap-x-8 gap-y-12 md:grid-cols-3 xl:grid-cols-4">
          {visible.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              onStyle={() => onStyleItem(item)}
              onEdit={() => setEditing(item)}
              onDelete={() => deleteItem(item.id)}
            />
          ))}
        </div>
      )}

      {/* Add/edit form, shown as a modal overlay */}
      {editing && (
        <ItemForm
          initial={editing === 'new' ? null : editing}
          onSave={saveItem}
          onCancel={() => setEditing(null)}
        />
      )}
    </div>
  );
}
