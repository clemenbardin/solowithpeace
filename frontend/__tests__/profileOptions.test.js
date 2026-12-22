import * as frontend from '../lib/profile';
import backend from '../../backend/constants/profile';

it.each(['INTERESTS', 'TIME_SLOTS', 'ACTIVITY_TYPES', 'GROUP_SIZES'])('%s est identique au backend', (key) => {
  expect(frontend[key]).toEqual(backend[key]);
});
