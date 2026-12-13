import type { EventFilters } from '../api/events';
import type { Category } from '../api/types';
import { toFormFields } from './formErrors';
import { parseRupeesToPaise, RUPEES_MESSAGE } from './rupees';

/** The filter panel's inputs, as typed. An empty string means "no filter". Prices are in rupees. */
export interface FilterForm {
  name: string;
  venue: string;
  category: Category | '';
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
}

export type FilterErrors = Partial<Record<keyof FilterForm, string>>;

export const EMPTY_FILTER_FORM: FilterForm = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

function priceError(text: string): string | undefined {
  if (text.trim() === '' || parseRupeesToPaise(text) !== null) return undefined;
  return RUPEES_MESSAGE;
}

/** The checks the browser can make before asking the server. An empty result means "valid". */
export function validateFilterForm(form: FilterForm): FilterErrors {
  const errors: FilterErrors = {};

  const minPriceError = priceError(form.minPrice);
  const maxPriceError = priceError(form.maxPrice);
  if (minPriceError) errors.minPrice = minPriceError;
  if (maxPriceError) errors.maxPrice = maxPriceError;

  // Date inputs give yyyy-mm-dd, which sorts as text in date order.
  if (form.from && form.to && form.from > form.to) {
    errors.from = 'The from date must not be after the to date.';
  }

  const min = parseRupeesToPaise(form.minPrice);
  const max = parseRupeesToPaise(form.maxPrice);
  if (min !== null && max !== null && min > max) {
    errors.minPrice = 'The minimum price must not be above the maximum.';
  }
  return errors;
}

// The cards show times in the viewer's timezone, so a chosen day means that day where the viewer is:
// from its first instant to its last. A time without an offset is parsed as local time.
function startOfLocalDay(date: string): string {
  return new Date(`${date}T00:00:00.000`).toISOString();
}

function endOfLocalDay(date: string): string {
  return new Date(`${date}T23:59:59.999`).toISOString();
}

/** A valid form as the query of GET /events/search. Blank inputs are left out; rupees become paise. */
export function toEventFilters(form: FilterForm): EventFilters {
  const filters: EventFilters = {};
  const name = form.name.trim();
  const venue = form.venue.trim();
  const minPriceInPaise = parseRupeesToPaise(form.minPrice);
  const maxPriceInPaise = parseRupeesToPaise(form.maxPrice);

  if (name) filters.name = name;
  if (venue) filters.venue = venue;
  if (form.category) filters.category = form.category;
  if (form.from) filters.from = startOfLocalDay(form.from);
  if (form.to) filters.to = endOfLocalDay(form.to);
  if (minPriceInPaise !== null) filters.minPriceInPaise = minPriceInPaise;
  if (maxPriceInPaise !== null) filters.maxPriceInPaise = maxPriceInPaise;
  return filters;
}

// The server names the price filters in paise; everything else has the form's own field name.
const SERVER_FIELDS: Record<string, keyof FilterForm> = {
  name: 'name',
  venue: 'venue',
  category: 'category',
  from: 'from',
  to: 'to',
  minPriceInPaise: 'minPrice',
  maxPriceInPaise: 'maxPrice',
};

/** The server's per-field validation messages (see `toFieldErrors`) under the form's field names. */
export function fromServerFilterErrors(serverErrors: Record<string, string>): FilterErrors {
  return toFormFields(serverErrors, SERVER_FIELDS);
}
