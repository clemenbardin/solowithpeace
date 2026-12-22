import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import Link from 'next/link';

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F6F1E6] text-zinc-900 font-sans flex flex-col">
      <header className="border-b border-zinc-200">
        <div className="mx-auto flex max-w-6xl items-center px-4 py-3">
          <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 text-white text-xs font-black">SW</span>
            <span className="text-sm font-semibold tracking-tight">SoloWithPeace</span>
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-3xl border border-zinc-200 bg-white/80 p-8 shadow-sm">
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-zinc-600">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{message}</p>
  );
}

export function TextField({ id, label, ...input }: ComponentPropsWithoutRef<'input'> & { id: string; label: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-zinc-600 uppercase tracking-wide">{label}</label>
      <input
        id={id}
        className="w-full rounded-xl border border-zinc-200 bg-[#F6F1E6]/60 px-4 py-3 text-sm placeholder-zinc-500 outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-300"
        {...input}
      />
    </div>
  );
}

export function PrimaryButton(props: ComponentPropsWithoutRef<'button'>) {
  return (
    <button
      className="inline-flex h-12 w-full items-center justify-center rounded-full bg-zinc-900 px-6 text-sm font-bold text-white transition hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:cursor-not-allowed disabled:opacity-60"
      {...props}
    />
  );
}

export function ConsentCheckbox({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 text-sm text-zinc-700">
      <input
        id="consent"
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 accent-zinc-900"
      />
      <span>
        J’accepte que mes données soient utilisées comme décrit dans la{' '}
        <Link href="/confidentialite" target="_blank" className="font-semibold underline underline-offset-2">politique de confidentialité</Link>.
      </span>
    </label>
  );
}
