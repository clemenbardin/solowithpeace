'use client';

import { useEffect, useId, type ReactNode, type RefObject } from 'react';

// Fermer passe toujours par close() : le navigateur rend alors le focus au bouton d'origine.
export default function Modal({ dialog, title, onClose, children }: { dialog: RefObject<HTMLDialogElement | null>; title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId();

  useEffect(() => { dialog.current?.showModal(); }, [dialog]);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose} className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-modal bg-white p-6 text-ink backdrop:bg-ink/60">
      <h2 id={titleId} className="mb-3 text-xl font-bold">{title}</h2>
      {children}
    </dialog>
  );
}
