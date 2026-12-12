import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SelectField } from './SelectField';

function renderSelect(error?: string) {
  render(
    <SelectField label="Category" name="category" defaultValue="sports" error={error}>
      <option value="concert">Concert</option>
      <option value="sports">Sports</option>
    </SelectField>,
  );
  return screen.getByRole('combobox', { name: 'Category' });
}

describe('SelectField', () => {
  it('is valid until it is given an error', () => {
    expect(renderSelect()).toBeValid();
  });

  it('is invalid and described by its error', () => {
    const select = renderSelect('Choose a category.');

    expect(select).toBeInvalid();
    expect(select).toHaveAccessibleDescription('Choose a category.');
  });
});
