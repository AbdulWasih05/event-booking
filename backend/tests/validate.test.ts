import express, { type Express } from 'express';
import request from 'supertest';
import { z } from 'zod';
import { errorHandler } from '../src/errors';
import { validate } from '../src/shared/validate';

const bodySchema = z
  .object({
    eventCode: z.string().toUpperCase(),
    tickets: z.number().int().min(1),
  })
  .strict();

const querySchema = z
  .object({
    minPriceInPaise: z.coerce.number().int().min(0).optional(),
  })
  .strict();

const paramsSchema = z.object({ id: z.uuid() }).strict();

/** A throwaway app: each route echoes what the validate middleware passed on. */
function buildApp(): Express {
  const app = express();
  app.use(express.json());

  app.post('/things', validate({ body: bodySchema }), (_req, res) => {
    res.json(res.locals.validated);
  });
  app.get('/things', validate({ query: querySchema }), (_req, res) => {
    res.json(res.locals.validated);
  });
  app.put(
    '/things/:id',
    validate({ params: paramsSchema, query: querySchema, body: bodySchema }),
    (_req, res) => {
      res.json(res.locals.validated);
    },
  );

  app.use(errorHandler);
  return app;
}

const VALID_ID = '3f2b8c1e-5d4a-4b6f-9a7c-1e2d3c4b5a69';

describe('validate middleware', () => {
  it('passes the parsed body on, including schema transforms', async () => {
    const response = await request(buildApp())
      .post('/things')
      .send({ eventCode: 'conc-2027-01', tickets: 2 })
      .expect(200);

    expect(response.body).toEqual({ body: { eventCode: 'CONC-2027-01', tickets: 2 } });
  });

  it('passes the parsed query on with coerced types', async () => {
    const response = await request(buildApp()).get('/things?minPriceInPaise=5000').expect(200);

    expect(response.body).toEqual({ query: { minPriceInPaise: 5000 } });
  });

  it('passes parsed params, query and body on together', async () => {
    const response = await request(buildApp())
      .put(`/things/${VALID_ID}?minPriceInPaise=1`)
      .send({ eventCode: 'ABC', tickets: 1 })
      .expect(200);

    expect(response.body).toEqual({
      params: { id: VALID_ID },
      query: { minPriceInPaise: 1 },
      body: { eventCode: 'ABC', tickets: 1 },
    });
  });

  it('rejects an invalid body with 400 VALIDATION_ERROR and field details', async () => {
    const response = await request(buildApp())
      .post('/things')
      .send({ eventCode: 'ABC', tickets: 0 })
      .expect(400);

    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.any(String),
        details: [{ path: 'body.tickets', message: expect.any(String) }],
      },
    });
  });

  it('reports every failing field, not only the first', async () => {
    const response = await request(buildApp()).post('/things').send({ tickets: 1.5 }).expect(400);

    const paths = response.body.error.details.map((detail: { path: string }) => detail.path);
    expect(paths.sort()).toEqual(['body.eventCode', 'body.tickets']);
  });

  it('rejects unknown body fields when the schema is strict', async () => {
    const response = await request(buildApp())
      .post('/things')
      .send({ eventCode: 'ABC', tickets: 1, role: 'ADMIN' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      { path: 'body', message: expect.stringContaining('role') },
    ]);
  });

  it('rejects a request with no body at all', async () => {
    const response = await request(buildApp()).post('/things').expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([{ path: 'body', message: expect.any(String) }]);
  });

  it('rejects an invalid query parameter', async () => {
    const response = await request(buildApp()).get('/things?minPriceInPaise=cheap').expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      { path: 'query.minPriceInPaise', message: expect.any(String) },
    ]);
  });

  it('rejects an unknown query parameter when the schema is strict', async () => {
    const response = await request(buildApp()).get('/things?colour=red').expect(400);

    expect(response.body.error.details).toEqual([
      { path: 'query', message: expect.stringContaining('colour') },
    ]);
  });

  it('rejects an invalid route param', async () => {
    const response = await request(buildApp())
      .put('/things/not-a-uuid')
      .send({ eventCode: 'ABC', tickets: 1 })
      .expect(400);

    expect(response.body.error.details).toEqual([
      { path: 'params.id', message: expect.any(String) },
    ]);
  });

  it('does not run the route handler when validation fails', async () => {
    const handler = jest.fn();
    const app = express();
    app.use(express.json());
    app.post('/things', validate({ body: bodySchema }), handler);
    app.use(errorHandler);

    await request(app).post('/things').send({ tickets: 'two' }).expect(400);

    expect(handler).not.toHaveBeenCalled();
  });
});
