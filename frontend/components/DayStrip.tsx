import { daysOf } from '../lib/trips';
import { WEEKDAYS } from '../lib/profile';

const CELL = 'flex min-w-0 flex-1 flex-col items-center py-1.5 text-xs leading-4 first:rounded-l-control last:rounded-r-control';
const MAX_DAYS = 14;

const TONES = {
  own: 'bg-primary-soft text-primary', // mes jours
  shared: 'bg-accent text-ink', // jours en commun
  inverse: 'bg-white/15 text-white',
};

// Bandes décoratives : les mêmes dates sont toujours écrites à côté.
export function StayStrip({ startDate, endDate, tone }: { startDate: string; endDate: string; tone: keyof typeof TONES }) {
  const days = daysOf(startDate, endDate);
  const hidden = days.length - MAX_DAYS;
  return (
    <div aria-hidden="true" className="flex max-w-xl items-center gap-2">
      <div className="flex flex-1 gap-px" style={{ maxWidth: `${Math.min(days.length, MAX_DAYS) * 3}rem` }}>
        {days.slice(0, MAX_DAYS).map(({ day, letter, number }) => (
          <span key={day} className={`${CELL} ${TONES[tone]}`}>{letter}<strong className="text-sm">{number}</strong></span>
        ))}
      </div>
      {hidden > 0 && <span className="text-xs font-semibold">+{hidden}</span>}
    </div>
  );
}

export function WeekStrip({ weekdays }: { weekdays: string[] }) {
  return (
    <div aria-hidden="true" className="flex max-w-60 gap-px">
      {WEEKDAYS.map((day) => <span key={day} className={`${CELL} font-semibold ${weekdays.includes(day) ? TONES.shared : 'bg-mist text-ink/70'}`}>{day[0]}</span>)}
    </div>
  );
}
