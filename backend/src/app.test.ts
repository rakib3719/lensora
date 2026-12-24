import supertest from 'supertest';

import app from './app';
import { validateDbEnv, validateEnv } from './app/config/env-schema';
import * as prismaLib from './lib/prisma';

describe('Lensora Foundation Endpoints', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('GET /health returns 200 and liveness payload without leaking secrets', async () => {
    const response = await supertest(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Server is healthy.');
    expect(response.body.data.status).toBe('ok');
  });

  it('GET /api/v1 returns 200 with API descriptor', async () => {
    const response = await supertest(app).get('/api/v1');
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.service).toBe('lensora-backend');
    expect(response.body.data.version).toBe('v1');
    expect(response.body.data.timezone).toBe('Asia/Dhaka');
    expect(response.body.data.currency).toBe('USD');
  });

  it('GET /health/ready returns 200 when database check succeeds', async () => {
    jest.spyOn(prismaLib, 'checkDatabaseConnection').mockResolvedValueOnce({
      ok: true,
      latencyMs: 12
    });

    const response = await supertest(app).get('/health/ready');
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.database).toBe('connected');
    expect(response.body.data.latencyMs).toBe(12);
  });

  it('GET /health/ready returns 503 when database is unavailable', async () => {
    jest.spyOn(prismaLib, 'checkDatabaseConnection').mockResolvedValueOnce({
      ok: false,
      latencyMs: 0,
      reason: 'MISSING_URL',
      error: 'DATABASE_URL is not configured.'
    });

    const response = await supertest(app).get('/health/ready');
    expect(response.status).toBe(503);
    expect(response.body.success).toBe(false);
    expect(response.body.data.status).toBe('not_ready');
    expect(response.body.data.database).toBe('disconnected');
  });

  it('returns 404 for unknown routes', async () => {
    const response = await supertest(app).get('/api/v1/non-existent-route');
    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
  });

  it('returns 400 with standard error envelope for malformed JSON payloads', async () => {
    const response = await supertest(app)
      .post('/api/v1/non-existent-route')
      .set('Content-Type', 'application/json')
      .send('{"invalid":');

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('Invalid JSON payload.');
    expect(response.body.errorSources).toEqual([
      { path: 'body', message: 'Invalid JSON payload.' }
    ]);
  });

  it('validates DATABASE_URL format and ignores optional provider secrets in db-only mode', () => {
    expect(() =>
      validateEnv({
        DATABASE_URL: 'mysql://user:secret@localhost:3306/db'
      })
    ).toThrow(/DATABASE_URL/);

    const dbEnv = validateDbEnv({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/lensora',
      ADMIN_EMAIL: 'not-an-email',
      STRIPE_SECRET_KEY: ''
    });

    expect(dbEnv.DATABASE_URL).toBe('postgresql://user:pass@localhost:5432/lensora');
    expect(dbEnv.DB_CONNECT_TIMEOUT_MS).toBe(10000);
  });
});
