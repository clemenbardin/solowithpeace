'use client';

import { useEffect, useId, type ReactNode, type RefObject } from 'react';

const BUTTON = 'h-11 rounded-full px-6 text-sm font-bold transition disabled:opacity-60';
export const PRIMARY = `${BUTTON} bg-zinc-900 text-white hover:bg-zinc-800`;
export const SECONDARY = `${BUTTON} border border-zinc-300 bg-white hover:border-zinc-500`;

// Fermer passe toujours par close() : le navigateur rend alors le focus au bouton d'origine.
export default function Modal({ dialog, title, onClose, children }: { dialog: RefObject<HTMLDialogElement | null>; title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId();

  useEffect(() => { dialog.current?.showModal(); }, [dialog]);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose} className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-6 text-zinc-900 backdrop:bg-zinc-900/50">
      <h2 id={titleId} className="mb-4 text-xl font-bold">{title}</h2>
      {children}
    </dialog>
  );
}
