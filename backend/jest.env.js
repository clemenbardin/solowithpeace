process.env.NODE_ENV = 'test';
process.env.AUTH_RATE_LIMIT = '10000';
process.env.API_RATE_LIMIT = '10000';
process.env.JWT_SECRET = 'test-only-secret';
process.env.MESSAGE_KEYS = Buffer.alloc(32, 1).toString('base64');
