const { resolveCity } = require('../../lib/cities');
const { today, addDays, fromDay } = require('../../lib/dates');

const CITIES = ['Barcelone', 'Lisbonne', 'Lyon'];

// Un voyage par voyageur, dans les trois prochains mois, sur peu de villes pour que des séjours se croisent.
function buildTrips(users) {
  return users.map((user, index) => {
    const { name, key } = resolveCity(CITIES[index % CITIES.length]);
    const start = addDays(today(), 3 + Math.floor(Math.random() * 80));
    return {
      owner: user._id,
      destination: name,
      destinationKey: key,
      startDate: fromDay(start),
      endDate: fromDay(addDays(start, 3 + Math.floor(Math.random() * 12))),
    };
  });
}

module.exports = { buildTrips };
