// Promise-based confirm dialog rendered by <DialogHost />.

import { useEffect, useRef, useSyncExternalStore } from 'react';

interface DialogRequest {
  title: string;
  body?: string;
  ok: string;
  cancel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}

let open: DialogRequest | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

export function confirmDialog(opts: Omit<DialogRequest, 'resolve'>): Promise<boolean> {
  return new Promise((resolve) => {
    open?.resolve(false);
    open = { ...opts, resolve };
    emit();
  });
}

export function alertDialog(title: string, body?: string): Promise<void> {
  return confirmDialog({ title, body, ok: 'OK' }).then(() => undefined);
}

function close(result: boolean) {
  const r = open;
  open = null;
  emit();
  r?.resolve(result);
}

export function DialogHost() {
  const req = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => open,
  );
  const okRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!req) return;
    const prev = document.activeElement as HTMLElement | null;
    // Focus the safe choice first.
    (cancelRef.current ?? okRef.current)?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(false);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [req]);
  if (!req) return null;
  return (
    <div className="modal-backdrop" onClick={() => close(false)}>
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="dlg-title">{req.title}</h2>
        {req.body && <p>{req.body}</p>}
        <div className="modal-actions">
          {req.cancel && (
            <button ref={cancelRef} type="button" className="btn btn-secondary" onClick={() => close(false)}>
              {req.cancel}
            </button>
          )}
          <button ref={okRef} type="button" className={req.danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={() => close(true)}>
            {req.ok}
          </button>
        </div>
      </div>
    </div>
  );
}
