import base from './playwright.config';

const config = { ...base, testDir: './tests/captures' };

export default config;
