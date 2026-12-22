import * as frontend from '../lib/profile';
import { CITIES } from '../lib/cities';
import backend from '../../backend/constants/profile';
import backendCities from '../../backend/constants/cities';

it.each(['INTERESTS', 'TIME_SLOTS', 'ACTIVITY_TYPES', 'GROUP_SIZES', 'WEEKDAYS'])('%s est identique au backend', (key) => {
  expect(frontend[key]).toEqual(backend[key]);
});

it('les villes proposées sont celles que reconnaît le backend', () => {
  expect(CITIES).toEqual(backendCities.map(([name]) => name));
});
