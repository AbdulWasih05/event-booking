import request from 'supertest';
import { buildTestApp } from './helpers/app';

describe('unknown routes', () => {
  it('responds 404 NOT_FOUND in the error shape for an unknown route', async () => {
    const response = await request(buildTestApp()).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: expect.any(String) },
    });
  });
});

describe('malformed JSON body', () => {
  it('responds 400 VALIDATION_ERROR in the error shape', async () => {
    const response = await request(buildTestApp())
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"tickets": ');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: 'VALIDATION_ERROR', message: expect.any(String) },
    });
  });
});

describe('request bodies the JSON parser refuses', () => {
  it('responds 413 PAYLOAD_TOO_LARGE in the error shape for a body over the 100kb limit', async () => {
    const response = await request(buildTestApp())
      .post('/api/health')
      .send({ padding: 'x'.repeat(101 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' },
    });
  });

  it('responds 415 UNSUPPORTED_MEDIA_TYPE in the error shape for an unsupported charset', async () => {
    const response = await request(buildTestApp())
      .post('/api/health')
      .set('Content-Type', 'application/json; charset=klingon')
      .send('{"tickets": 1}');

    expect(response.status).toBe(415);
    expect(response.body).toEqual({
      error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Request body encoding is not supported' },
    });
  });
});
