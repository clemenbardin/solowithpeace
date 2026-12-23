const BUTTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-5 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';

export const PRIMARY = `${BUTTON} bg-primary text-white hover:bg-primary-dark`;
export const SECONDARY = `${BUTTON} border border-primary/50 bg-white text-primary hover:bg-primary-soft`;
export const DANGER = `${BUTTON} bg-danger text-white hover:bg-danger/90`;
export const ACCENT = `${BUTTON} bg-accent text-ink hover:bg-white focus-visible:outline-white`; // sur fond bleu
export const LINK = 'font-semibold text-primary underline underline-offset-4 hover:text-primary-dark';
export const CARD = 'rounded-card border border-line bg-white p-5 sm:p-6';
export const FIELD = 'w-full rounded-control border border-muted bg-white px-3 py-2.5 text-base text-ink placeholder:text-muted focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary';
