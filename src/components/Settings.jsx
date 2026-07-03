import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

const labelClass = 'kicker block mb-1.5';
const selectClass =
  'h-9 border border-input bg-card px-3 text-sm rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:border-ring';

export default function Settings() {
  const [hasKey, setHasKey] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [message, setMessage] = useState('');
  const [profile, setProfile] = useState({
    description: '', favoriteColors: '', avoidColors: '', notes: '',
  });
  const [profileMessage, setProfileMessage] = useState('');
  const [watch, setWatch] = useState({ folder: null, active: false, hasKey: false });

  useEffect(() => {
    window.api.hasApiKey().then(setHasKey);
    window.api.getProfile().then(setProfile);
    window.api.getWatchStatus().then(setWatch);
  }, []);

  // Update one profile field, keeping the rest unchanged.
  const setField = (field) => (e) => setProfile({ ...profile, [field]: e.target.value });

  async function saveProfile(e) {
    e.preventDefault();
    await window.api.setProfile(profile);
    setProfileMessage('Style profile saved — the stylist will use it from your next suggestion.');
  }

  async function chooseWatchFolder() {
    const result = await window.api.chooseWatchFolder(); // opens folder picker
    if (result) setWatch((prev) => ({ ...prev, folder: result.folder, active: result.active }));
  }

  async function disableWatchFolder() {
    await window.api.disableWatchFolder();
    setWatch((prev) => ({ ...prev, folder: null, active: false }));
  }

  async function saveKey(e) {
    e.preventDefault();
    if (!keyInput.trim()) return;
    try {
      await window.api.setApiKey(keyInput);
      setKeyInput(''); // wipe it from the form immediately
      setHasKey(true);
      setMessage('API key saved securely. Auto-tagging is now enabled.');
    } catch (err) {
      setMessage(`Could not save the key: ${err.message}`);
    }
  }

  async function removeKey() {
    await window.api.clearApiKey();
    setHasKey(false);
    setMessage('API key removed.');
  }

  const card = 'fade-up mt-8 border border-border bg-card p-7';

  return (
    <div className="mx-auto max-w-2xl">
      <header className="fade-up">
        <p className="kicker">The back office</p>
        <h2 className="mt-2 font-display text-5xl tracking-tight">Settings</h2>
      </header>

      <div className="hairline mt-6" />

      {/* ---- Style profile ---- */}
      <section className={card}>
        <h3 className="font-display text-2xl">Style profile</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Tell the stylist about your taste in your own words. This outranks
          everything else when outfits are suggested — it's your style contract.
        </p>
        <form className="mt-5 flex flex-col gap-4" onSubmit={saveProfile}>
          <label>
            <span className={labelClass}>How would you describe your style?</span>
            <Textarea
              rows="3"
              placeholder="e.g. Relaxed but put-together. I like clean silhouettes, natural fabrics, and one interesting piece per outfit."
              value={profile.description}
              onChange={setField('description')}
            />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label>
              <span className={labelClass}>Colours you love wearing</span>
              <Input placeholder="e.g. cream, olive, rust, navy" value={profile.favoriteColors} onChange={setField('favoriteColors')} />
            </label>
            <label>
              <span className={labelClass}>Colours to avoid</span>
              <Input placeholder="e.g. neon anything" value={profile.avoidColors} onChange={setField('avoidColors')} />
            </label>
          </div>
          <label>
            <span className={labelClass}>Other preferences & no-gos</span>
            <Textarea
              rows="2"
              placeholder="e.g. no heels on workdays; I prefer modest necklines; love layering"
              value={profile.notes}
              onChange={setField('notes')}
            />
          </label>
          <div>
            <Button type="submit" className="text-xs uppercase tracking-[0.15em] px-6">Save profile</Button>
          </div>
        </form>
        {profileMessage && (
          <p className="mt-3 font-display text-sm italic text-accent">{profileMessage}</p>
        )}
      </section>

      {/* ---- Budget ---- */}
      <section className={`${card} fade-up-1`}>
        <h3 className="font-display text-2xl">Monthly shopping budget</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          The shopping advisor keeps its 1–3 monthly suggestions within this total.
        </p>
        <form className="mt-5 flex gap-3" onSubmit={saveProfile}>
          <Input
            type="number"
            min="0"
            placeholder="e.g. 150"
            className="max-w-36"
            value={profile.budget}
            onChange={setField('budget')}
          />
          <select className={selectClass} value={profile.currency} onChange={setField('currency')}>
            {['USD', 'EUR', 'GBP', 'JOD'].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <Button type="submit" className="text-xs uppercase tracking-[0.15em] px-6">Save budget</Button>
        </form>
      </section>

      {/* ---- Watch folder ---- */}
      <section className={`${card} fade-up-2`}>
        <h3 className="font-display text-2xl">Watch folder</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Drop clothing photos into this folder and they're auto-tagged and
          added to your wardrobe — while the app is open, or on next launch.
          Processed photos move to an “Added” subfolder. Requires the API key below.
        </p>
        <div className="mt-5">
          {watch.folder ? (
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="secondary" className="rounded-full px-3 py-1">
                {watch.active ? 'Watching' : 'Folder missing'}
              </Badge>
              <code className="max-w-60 truncate bg-muted px-2.5 py-1 text-xs">{watch.folder}</code>
              <Button variant="outline" size="sm" onClick={disableWatchFolder} className="text-xs uppercase tracking-[0.12em]">
                Stop watching
              </Button>
            </div>
          ) : (
            <Button onClick={chooseWatchFolder} className="text-xs uppercase tracking-[0.15em] px-6">
              Choose a folder…
            </Button>
          )}
        </div>
      </section>

      {/* ---- API key ---- */}
      <section className={`${card} fade-up-3 mb-10`}>
        <h3 className="font-display text-2xl">Anthropic API key</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Used for AI auto-tagging and outfit suggestions. Get a key at{' '}
          <strong className="text-foreground">platform.claude.com</strong> → API Keys. It is
          encrypted with your Mac's Keychain and never leaves this computer
          except to call the Anthropic API.
        </p>
        <div className="mt-5">
          {hasKey ? (
            <div className="flex items-center gap-3">
              <Badge variant="secondary" className="rounded-full px-3 py-1">✓ Key saved</Badge>
              <Button variant="outline" size="sm" onClick={removeKey} className="text-xs uppercase tracking-[0.12em]">
                Remove key
              </Button>
            </div>
          ) : (
            <form className="flex gap-3" onSubmit={saveKey}>
              <Input
                type="password"
                placeholder="sk-ant-..."
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                autoComplete="off"
              />
              <Button type="submit" className="text-xs uppercase tracking-[0.15em] px-6">Save key</Button>
            </form>
          )}
        </div>
        {message && <p className="mt-3 font-display text-sm italic text-accent">{message}</p>}
      </section>
    </div>
  );
}
