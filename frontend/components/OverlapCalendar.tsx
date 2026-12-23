const DAYS = ['jeu. 10', 'ven. 11', 'sam. 12', 'dim. 13', 'lun. 14', 'mar. 15', 'mer. 16', 'jeu. 17', 'ven. 18'];

// L'idée du produit en une image : deux séjours se croisent, les jours en commun ressortent.
export default function OverlapCalendar() {
  return (
    <figure className="w-full text-white">
      <div role="img" aria-label="Exemple : Léa est à Barcelone du 11 au 16 juin, Thomas du 13 au 18 juin. Ils ont 4 jours en commun." className="relative grid grid-cols-9 gap-y-3 pb-12">
        <div className="absolute inset-y-0 left-[calc(100%/9*3)] w-[calc(100%/9*4)] origin-top rounded-card bg-accent motion-safe:animate-overlap" />
        {DAYS.map((day) => {
          const [name, number] = day.split(' ');
          const shared = Number(number) >= 13 && Number(number) <= 16;
          return (
            <span key={day} className={`relative pt-3 text-center text-xs leading-5 ${shared ? 'font-semibold text-ink' : 'text-white/85'}`}>
              {name}<br /><span className="text-base font-semibold sm:text-xl">{number}</span>
            </span>
          );
        })}
        <span className="relative col-start-2 col-end-8 row-start-2 flex h-12 origin-left items-center rounded-control bg-white px-3 font-semibold text-primary motion-safe:animate-stay sm:h-14 sm:px-4">Léa</span>
        <span className="relative col-start-4 col-end-10 row-start-3 flex h-12 origin-left items-center justify-end rounded-control bg-[#bfd4e8] px-3 font-semibold text-primary motion-safe:animate-stay sm:h-14 sm:px-4">Thomas</span>
        <span className="absolute bottom-0 left-[calc(100%/9*3)] flex h-12 w-[calc(100%/9*4)] items-center justify-center text-sm font-bold text-ink sm:text-base motion-safe:animate-overlap">4 jours en commun</span>
      </div>
      <figcaption className="mt-4 text-sm text-white/85">Exemple : deux séjours à Barcelone, en juin.</figcaption>
    </figure>
  );
}
