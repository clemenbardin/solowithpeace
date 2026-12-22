const CITIES = require('../constants/cities');

const normalize = (value) => value
  .normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const KNOWN = new Map(CITIES.flatMap(([name, ...aliases]) => [name, ...aliases].map((alias) => [normalize(alias), name])));

// « barcelona », « Barcelone, Espagne » et « BARCELONE » désignent la même ville pour le matching.
function resolveCity(input) {
  const typed = input.split(',')[0].trim().replace(/\s+/g, ' ');
  const name = KNOWN.get(normalize(typed)) || typed;
  return { name, key: normalize(name) };
}

module.exports = { resolveCity };
