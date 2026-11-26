import { useRef, useState } from 'react';
import { recognitionSupported } from '../lib/speech';
import { paths } from '../router';
import { StateError } from '../state/schema';
import { exportFileName, parseImport, serialise, store, useGameState } from '../state/store';
import { alertDialog, confirmDialog } from '../ui/dialog';
import { Icon } from '../ui/icons';

function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="setting-row">
      <span>
        {label}
        {hint && <span className="setting-hint">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function Settings() {
  const state = useGameState();
  const s = state.settings;
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  const doExport = () => {
    const blob = new Blob([serialise(store.get())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Progress file downloaded.');
  };

  const doImport = async (file: File) => {
    try {
      const next = parseImport(await file.text());
      const chapters = Object.keys(next.chapters).length;
      const ok = await confirmDialog({
        title: 'Replace your progress?',
        body: `This file has progress for ${chapters} ${chapters === 1 ? 'chapter' : 'chapters'}. Your current progress on this device will be replaced.`,
        ok: 'Replace',
        cancel: 'Cancel',
        danger: true,
      });
      if (!ok) return;
      store.commit({ ...next, introSeen: true });
      setMessage('Progress imported.');
    } catch (e) {
      await alertDialog('Could not import', e instanceof StateError ? e.message : 'This file could not be read.');
    }
  };

  const doReset = async () => {
    const ok = await confirmDialog({
      title: 'Reset all progress?',
      body: 'All stars and finished chapters on this device will be deleted. This cannot be undone. Export your progress first if you want to keep it.',
      ok: 'Reset',
      cancel: 'Cancel',
      danger: true,
    });
    if (ok) {
      store.reset();
      setMessage('Progress reset.');
    }
  };

  return (
    <div className="screen settings">
      <header className="top-bar">
        <a className="sticker-btn" href={paths.home()} aria-label="Back">
          <Icon name="back" />
        </a>
        <div className="top-bar-mid">
          <h1 className="top-title">Settings</h1>
        </div>
        <span className="icon-btn-spacer" />
      </header>
      <main>
        {!store.persistent && (
          <p className="notice" role="status">
            This browser is not saving progress (for example in private browsing). Use Export to keep it.
          </p>
        )}
        <section className="card">
          <h2>Sound and video</h2>
          <Toggle label="Sound effects" checked={s.sound} onChange={(v) => store.updateSettings({ sound: v })} />
          <Toggle label="Subtitles on by default" checked={s.subtitles} onChange={(v) => store.updateSettings({ subtitles: v })} />
        </section>

        <section className="card">
          <h2>Say it</h2>
          <fieldset className="radio-group">
            <legend className="sr-only">Speech mode</legend>
            <label className="setting-row">
              <span>
                Automatic speech check
                <span className="setting-hint">
                  {recognitionSupported ? 'The game checks each word you say.' : 'Not available in this browser – self-check is used instead.'}
                </span>
              </span>
              <input type="radio" name="speech" checked={s.speechMode === 'auto'} onChange={() => store.updateSettings({ speechMode: 'auto' })} />
            </label>
            <label className="setting-row">
              <span>
                Self-check
                <span className="setting-hint">Record, listen back, and decide yourself.</span>
              </span>
              <input type="radio" name="speech" checked={s.speechMode === 'self-check'} onChange={() => store.updateSettings({ speechMode: 'self-check' })} />
            </label>
          </fieldset>
        </section>

        <section className="card">
          <h2>Progress</h2>
          <p className="muted">Progress is saved only on this device. Export it to keep a copy or move it to another device.</p>
          <div className="button-row">
            <button type="button" className="btn btn-secondary" onClick={doExport}>
              <Icon name="download" size={20} /> Export progress
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" size={20} /> Import progress
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void doImport(f);
              }}
            />
          </div>
          <button type="button" className="btn btn-danger-outline" onClick={() => void doReset()}>
            Reset all progress
          </button>
          {message && (
            <p className="muted" role="status">
              {message}
            </p>
          )}
        </section>
        <p className="muted center small">
          Tale Trail v{__APP_VERSION__}
        </p>
      </main>
    </div>
  );
}
