// Photos hébergées par le site (public/photos). Une ville absente reçoit une photo générale.
const CITY_PHOTOS = [
  'amsterdam', 'athenes', 'bangkok', 'barcelone', 'berlin', 'bruxelles', 'budapest', 'buenos-aires', 'copenhague', 'dublin', 'edimbourg',
  'florence', 'istanbul', 'kyoto', 'lisbonne', 'londres', 'madrid', 'marrakech', 'marseille', 'milan', 'montreal', 'new-york', 'nice',
  'paris', 'porto', 'prague', 'rome', 'seoul', 'stockholm', 'tokyo', 'varsovie', 'venise', 'vienne',
];

export function cityPhoto(city: string) {
  const slug = city.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '-');
  return `/photos/${CITY_PHOTOS.includes(slug) ? slug : 'carte'}.webp`;
}
