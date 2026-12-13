import { ApiError } from '../api/client';
import { toFieldErrors, toUserMessage } from '../api/errors';

/** A message for each field that is wrong. An empty object means "valid". */
export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

export function hasErrors(errors: FieldErrors<string>): boolean {
  return Object.keys(errors).length > 0;
}

/** Drops the fields that have no error, so an empty object means "valid". */
export function onlyErrors<Field extends string>(
  errors: Record<Field, string | undefined>,
): FieldErrors<Field> {
  const result: FieldErrors<Field> = {};
  for (const field of Object.keys(errors) as Field[]) {
    if (errors[field] !== undefined) result[field] = errors[field];
  }
  return result;
}

/**
 * The server's per-field messages (see `toFieldErrors`) under the form's own field names.
 * `formFields` maps the server's name to the form's; a field the form does not have is left out.
 */
export function toFormFields<Field extends string>(
  serverErrors: Record<string, string>,
  formFields: Record<string, Field>,
): FieldErrors<Field> {
  const errors: FieldErrors<Field> = {};
  for (const [serverField, message] of Object.entries(serverErrors)) {
    const field = formFields[serverField];
    if (field) errors[field] = message;
  }
  return errors;
}

/**
 * Sorts a failed submit into errors for the form's own fields and, when none of them is to blame,
 * one message for the whole form.
 * `conflictFields` names the field behind an error code that is about one field,
 * for example `{ EMAIL_TAKEN: 'email' }`.
 */
export function fromServerError<Field extends string>(
  error: unknown,
  formFields: Record<string, Field>,
  conflictFields: Record<string, Field> = {},
): { fieldErrors: FieldErrors<Field>; formError?: string } {
  const conflictField = error instanceof ApiError ? conflictFields[error.code] : undefined;
  if (conflictField) {
    const fieldErrors: FieldErrors<Field> = {};
    fieldErrors[conflictField] = toUserMessage(error);
    return { fieldErrors };
  }

  const fieldErrors = toFormFields(toFieldErrors(error), formFields);
  return hasErrors(fieldErrors)
    ? { fieldErrors }
    : { fieldErrors, formError: toUserMessage(error) };
}
