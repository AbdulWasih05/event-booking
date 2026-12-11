import request from 'supertest';
import { createApp } from '../src/app';

describe('unknown routes', () => {
  it('responds 404 NOT_FOUND in the error shape for an unknown route', async () => {
    const response = await request(createApp()).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: expect.any(String) },
    });
  });
});
