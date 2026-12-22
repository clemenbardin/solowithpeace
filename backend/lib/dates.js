const DAY_MS = 24 * 60 * 60 * 1000;

// Les dates de séjour sont des jours calendaires, stockés à minuit UTC et échangés en AAAA-MM-JJ.
const toDay = (date) => date.toISOString().slice(0, 10);
const fromDay = (day) => new Date(`${day}T00:00:00.000Z`);
const today = () => toDay(new Date());
const addDays = (day, count) => toDay(new Date(fromDay(day).getTime() + count * DAY_MS));
const daysBetween = (start, end) => (fromDay(end) - fromDay(start)) / DAY_MS;

module.exports = { toDay, fromDay, today, addDays, daysBetween };
