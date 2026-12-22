const { resolveCity } = require('../../lib/cities');
const { today, addDays, fromDay } = require('../../lib/dates');

const CITIES = ['Barcelone', 'Lisbonne', 'Lyon'];

// Séjour commun garanti : chacun d'eux a toujours au moins trois suggestions (critère J4 du CDC, avec Amina sur place).
const DEMO_TRAVELLERS = ['alice@example.com', 'lea@example.com', 'thomas@example.com'];

// Un voyage par voyageur, dans les trois prochains mois, sur peu de villes pour que des séjours se croisent.
function buildTrips(users) {
  return users.map((user, index) => {
    const isDemo = DEMO_TRAVELLERS.includes(user.email);
    const { name, key } = resolveCity(isDemo ? 'Barcelone' : CITIES[index % CITIES.length]);
    const start = addDays(today(), isDemo ? 20 : 3 + Math.floor(Math.random() * 80));
    return {
      owner: user._id,
      destination: name,
      destinationKey: key,
      startDate: fromDay(start),
      endDate: fromDay(addDays(start, isDemo ? 7 : 3 + Math.floor(Math.random() * 12))),
    };
  });
}

module.exports = { buildTrips };
