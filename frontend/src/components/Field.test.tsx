import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Field } from './Field';

describe('Field', () => {
  it('labels its input', () => {
    render(<Field label="Venue" name="venue" />);

    expect(screen.getByLabelText('Venue')).toHaveAttribute('name', 'venue');
  });

  it('is valid and described by its hint when there is no error', () => {
    render(<Field label="Password" name="password" hint="At least 8 characters." />);

    expect(screen.getByLabelText('Password')).toBeValid();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('At least 8 characters.');
  });

  it('is invalid and described by its error, which replaces the hint', () => {
    render(
      <Field
        label="Password"
        name="password"
        hint="At least 8 characters."
        error="Use at least 8 characters."
      />,
    );

    expect(screen.getByLabelText('Password')).toBeInvalid();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
      'Use at least 8 characters.',
    );
  });
});
