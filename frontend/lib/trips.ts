export type Trip = {
  id: string;
  destination: string;
  startDate: string;
  endDate: string;
  status: 'upcoming' | 'ongoing' | 'completed';
};

export type TripInput = Pick<Trip, 'destination' | 'startDate' | 'endDate'>;

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' });

export function formatStay({ startDate, endDate }: TripInput) {
  const full = { day: 'numeric', month: 'long', year: 'numeric' } as const;
  if (startDate === endDate) return `Le ${format(startDate, full)}`;
  const sameYear = startDate.slice(0, 4) === endDate.slice(0, 4);
  return `Du ${format(startDate, sameYear ? { day: 'numeric', month: 'long' } : full)} au ${format(endDate, full)}`;
}

// Jour courant dans le fuseau du visiteur, au format AAAA-MM-JJ.
export function localToday(now = new Date()) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

const LETTERS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const DAY_MS = 86_400_000;

export function daysOf(startDate: string, endDate: string) {
  const start = Date.parse(startDate);
  const count = Math.max(0, Math.round((Date.parse(endDate) - start) / DAY_MS) + 1);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(start + index * DAY_MS);
    return { day: date.toISOString().slice(0, 10), letter: LETTERS[date.getUTCDay()], number: date.getUTCDate() };
  });
}

export function countdown({ startDate }: Pick<Trip, 'startDate'>, today = localToday()) {
  const days = Math.round((Date.parse(startDate) - Date.parse(today)) / DAY_MS);
  if (days <= 0) return 'En ce moment';
  return days === 1 ? 'Demain' : `Dans ${days} jours`;
}
