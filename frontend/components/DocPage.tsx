import type { ReactNode } from 'react';
import Brand from './Brand';
import SiteFooter from './SiteFooter';

// Pages à lire : aide et textes légaux.
export default function DocPage({ title, intro, sections }: { title: string; intro: string; sections: { id: string; title: string; content: ReactNode }[] }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line"><div className="mx-auto max-w-5xl px-4 py-2"><Brand /></div></header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 max-w-prose leading-6">{intro}</p>
        <div className="mt-8 grid gap-8 md:grid-cols-[14rem_1fr] md:gap-12">
          <nav aria-label="Sommaire" className="self-start md:sticky md:top-6">
            <ul className="border-l-2 border-line">
              {sections.map(({ id, title: label }) => (
                <li key={id}><a href={`#${id}`} className="block min-h-11 px-4 py-2.5 text-sm font-medium hover:text-primary hover:underline underline-offset-4">{label}</a></li>
              ))}
            </ul>
          </nav>
          <div className="flex max-w-prose flex-col gap-10">
            {sections.map(({ id, title: heading, content }) => (
              <section key={id} id={id} className="scroll-mt-6">
                <h2 className="mb-3 text-xl font-bold">{heading}</h2>
                <div className="flex flex-col gap-3 leading-7">{content}</div>
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
