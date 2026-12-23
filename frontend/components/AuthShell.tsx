'use client';

import { useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import Link from 'next/link';
import { CircleAlert } from 'lucide-react';
import Brand from './Brand';
import Photo from './Photo';
import { FIELD, LINK, PRIMARY } from './ui';

// Formulaires hors espace membre : la saisie, et une photo à droite (en bandeau sur mobile).
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      <div className="flex flex-col px-4 sm:px-8">
        <header className="py-2"><Brand /></header>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-base leading-6 text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </main>
      </div>
      <Photo src="/photos/soir.webp" sizes="(min-width: 1024px) 50vw, 100vw" className="order-first h-40 lg:order-none lg:h-auto" />
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-5 flex items-start gap-2 rounded-control bg-danger-soft px-4 py-3 text-sm leading-5 text-danger">
      <CircleAlert aria-hidden="true" /><span>{message}</span>
    </p>
  );
}

export function TextField({ id, label, hint, ...input }: ComponentPropsWithoutRef<'input'> & { id: string; label: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <input id={id} aria-describedby={hint && `${id}-hint`} className={FIELD} {...input} />
      {hint && <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function PasswordField(props: Omit<ComponentPropsWithoutRef<typeof TextField>, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <TextField {...props} type={visible ? 'text' : 'password'} />
      <label className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="h-5 w-5 accent-primary" />
        Afficher la saisie
      </label>
    </div>
  );
}

export function OrDivider() {
  return (
    <div className="my-6 flex items-center gap-3 text-sm text-muted">
      <span className="h-px flex-1 bg-line" />ou<span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function PrimaryButton(props: ComponentPropsWithoutRef<'button'>) {
  return <button className={`${PRIMARY} w-full`} {...props} />;
}

export function ConsentCheckbox({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 text-sm leading-6">
      <input id="consent" type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
      <span>
        J’accepte que mes données soient utilisées comme décrit dans la{' '}
        <Link href="/confidentialite" target="_blank" className={LINK}>politique de confidentialité</Link>.
      </span>
    </label>
  );
}
