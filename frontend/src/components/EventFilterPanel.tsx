import { ChevronDown, LayoutGrid, Search, SlidersHorizontal } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import type { EventFilters } from '../api/events';
import { CATEGORIES, type Category } from '../api/types';
import { CATEGORY_LABELS } from '../lib/categories';
import {
  EMPTY_FILTER_FORM,
  toEventFilters,
  validateFilterForm,
  type FilterErrors,
  type FilterForm,
} from '../lib/eventFilters';
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid';
import { Button } from './Button';
import { CATEGORY_ICONS } from './categoryIcons';
import { Field } from './Field';
import { ICON, ICON_SM } from './icons';
import { SelectField } from './SelectField';

interface EventFilterPanelProps {
  /** Called with the filters to apply: on Search with a valid form, and with none on Clear. */
  onApply: (filters: EventFilters) => void;
  /** What the server refused in the last search, by form field. */
  serverErrors?: FilterErrors;
}

/** The browse chips: the categories as a shopper would say them, plus "All" for no category. */
const CATEGORY_CHIPS: { value: Category | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'concert', label: 'Concerts' },
  { value: 'conference', label: 'Conferences' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
];

/** The less-used filters, kept behind "More filters" until one of them is wanted. */
const MORE_FIELDS = ['from', 'to', 'minPrice', 'maxPrice'] as const;

/**
 * The search form above the event list. Nothing is searched until Search is pressed.
 * The everyday filters sit in one row; dates and prices open beneath it on request.
 * The category chips are the quick way in: one sets the same category as the select and searches at once.
 */
export function EventFilterPanel({ onApply, serverErrors = {} }: EventFilterPanelProps) {
  const [form, setForm] = useState<FilterForm>(EMPTY_FILTER_FORM);
  const [clientErrors, setClientErrors] = useState<FilterErrors>({});
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();
  const errors: FilterErrors = { ...serverErrors, ...clientErrors };
  const moreId = useId();
  const [wantsMore, setWantsMore] = useState(false);
  // A filter that is set, or was refused, is never hidden: what narrows the list stays in view.
  const isMoreInUse = MORE_FIELDS.some((field) => form[field] !== '' || errors[field]);
  const isMoreOpen = wantsMore || isMoreInUse;

  function setField<Key extends keyof FilterForm>(field: Key, value: FilterForm[Key]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function textField(field: Exclude<keyof FilterForm, 'category'>) {
    return {
      name: field,
      value: form[field],
      error: errors[field],
      onChange: (change: { target: { value: string } }) => setField(field, change.target.value),
    };
  }

  function search(filled: FilterForm) {
    const found = validateFilterForm(filled);
    setClientErrors(found);
    if (Object.keys(found).length === 0) onApply(toEventFilters(filled));
    else focusFirstInvalid();
  }

  function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    search(form);
  }

  function browseCategory(category: Category | '') {
    const filled = { ...form, category };
    setForm(filled);
    search(filled);
  }

  function handleClear() {
    setForm(EMPTY_FILTER_FORM);
    setClientErrors({});
    onApply({});
  }

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} aria-label="Search events">
      {/* Scrolls sideways on a phone instead of wrapping, so the tickets stay close to the top. */}
      <div
        role="group"
        aria-label="Browse by category"
        className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {CATEGORY_CHIPS.map(({ value, label }) => {
          const Icon = value === '' ? LayoutGrid : CATEGORY_ICONS[value];
          const isActive = form.category === value;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={isActive}
              onClick={() => browseCategory(value)}
              className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-[background-color,border-color,color,scale] duration-150 active:scale-[0.98] touch:h-10 ${
                isActive
                  ? 'border-ink bg-ink text-paper'
                  : 'border-rule-strong bg-paper text-ink-2 hover:border-subtle hover:bg-sheet hover:text-ink'
              }`}
            >
              <Icon {...ICON_SM} />
              {label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-x-3 gap-y-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_11rem_auto]">
        <Field label="Event name" autoComplete="off" {...textField('name')} />
        <Field label="Venue" autoComplete="off" {...textField('venue')} />
        <SelectField
          label="Category"
          name="category"
          value={form.category}
          error={errors.category}
          onChange={(change) => setField('category', change.target.value as Category | '')}
        >
          <option value="">All</option>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABELS[category]}
            </option>
          ))}
        </SelectField>

        {/* The margin stands in for a label's height, so the buttons sit level with the inputs. */}
        <div className="flex flex-wrap gap-2 sm:mt-[26px] sm:self-start">
          <Button
            variant="secondary"
            className="max-sm:flex-1"
            aria-expanded={isMoreOpen}
            aria-controls={moreId}
            // Not `disabled`: the button keeps its place in the tab order and can say why.
            aria-disabled={isMoreInUse || undefined}
            title={isMoreInUse ? 'Clear the date and price filters to hide them' : undefined}
            onClick={() => !isMoreInUse && setWantsMore(!wantsMore)}
          >
            <SlidersHorizontal {...ICON} />
            More filters
            <ChevronDown
              {...ICON}
              className={`transition-transform duration-300 ease-spring ${isMoreOpen ? 'rotate-180' : ''}`}
            />
          </Button>
          <Button type="submit" className="max-sm:flex-1">
            <Search {...ICON} />
            Search
          </Button>
          <Button variant="secondary" className="max-sm:flex-1" onClick={handleClear}>
            Clear
          </Button>
        </div>
      </div>

      <div id={moreId}>
        {isMoreOpen && (
          <div className="mt-4 grid animate-fade-in grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4">
            <Field label="From date" type="date" {...textField('from')} />
            <Field label="To date" type="date" {...textField('to')} />
            <Field
              label="Min price (₹)"
              inputMode="decimal"
              autoComplete="off"
              {...textField('minPrice')}
            />
            <Field
              label="Max price (₹)"
              inputMode="decimal"
              autoComplete="off"
              {...textField('maxPrice')}
            />
          </div>
        )}
      </div>
    </form>
  );
}
