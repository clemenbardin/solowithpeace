const BUTTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';

export const PRIMARY = `${BUTTON} bg-primary text-white hover:bg-primary-dark`;
export const SECONDARY = `${BUTTON} border border-muted bg-white text-ink hover:bg-mist`;
export const DANGER = `${BUTTON} bg-danger text-white hover:bg-danger/90`;
export const ON_PHOTO = `${BUTTON} bg-white text-ink hover:bg-mist focus-visible:outline-white`;
export const LINK = 'font-semibold text-primary underline underline-offset-4 hover:text-primary-dark';
export const CARD = 'rounded-modal border border-line bg-white p-5 sm:p-6';
export const FIELD = 'w-full rounded-control border border-muted bg-white px-3 py-2.5 text-base text-ink placeholder:text-muted focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary';
export const CHIP = 'inline-flex min-h-11 cursor-pointer items-center rounded-full border border-muted bg-white px-4 text-sm font-medium transition-colors hover:bg-mist';
