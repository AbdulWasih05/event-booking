import type { RequestHandler } from 'express';
import type { IdParams } from '../shared/schemas';
import { validated } from '../shared/validate';
import type { AddSeatsInput, CreateEventInput, EventFilters, UpdateEventInput } from './schemas';
import type { EventService } from './service';

export function createEventController(eventService: EventService) {
  const create: RequestHandler = async (_req, res) => {
    const { body } = validated<{ body: CreateEventInput }>(res);
    res.status(201).json(await eventService.create(body));
  };

  const list: RequestHandler = async (_req, res) => {
    res.json(await eventService.search());
  };

  const search: RequestHandler = async (_req, res) => {
    const { query } = validated<{ query: EventFilters }>(res);
    res.json(await eventService.search(query));
  };

  const update: RequestHandler = async (_req, res) => {
    const { params, body } = validated<{ params: IdParams; body: UpdateEventInput }>(res);
    res.json(await eventService.update(params.id, body));
  };

  const remove: RequestHandler = async (_req, res) => {
    const { params } = validated<{ params: IdParams }>(res);
    await eventService.remove(params.id);
    res.status(204).end();
  };

  const addSeats: RequestHandler = async (_req, res) => {
    const { params, body } = validated<{ params: IdParams; body: AddSeatsInput }>(res);
    res.json(await eventService.addSeats(params.id, body.seats));
  };

  return { create, list, search, update, remove, addSeats };
}
