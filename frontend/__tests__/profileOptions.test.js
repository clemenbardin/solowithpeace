import * as frontend from '../lib/profile';
import * as moderation from '../lib/moderation';
import { CITIES } from '../lib/cities';
import backend from '../../backend/constants/profile';
import backendModeration from '../../backend/constants/moderation';
import backendCities from '../../backend/constants/cities';

it.each(['INTERESTS', 'TIME_SLOTS', 'ACTIVITY_TYPES', 'GROUP_SIZES', 'WEEKDAYS'])('%s est identique au backend', (key) => {
  expect(frontend[key]).toEqual(backend[key]);
});

it('les motifs de signalement sont identiques au backend', () => {
  expect(backendModeration).toMatchObject({ ...moderation });
});

it('les villes proposées sont celles que reconnaît le backend', () => {
  expect(CITIES).toEqual(backendCities.map(([name]) => name));
});
