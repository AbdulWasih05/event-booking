import { onlyErrors } from './formErrors';

// Deliberately loose: something@something.tld with no spaces. The server has the final say.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME_LENGTH = 100;
const MIN_PASSWORD_LENGTH = 8;
// bcrypt reads only the first 72 bytes, so the server refuses longer passwords. Bytes, not characters.
const MAX_PASSWORD_BYTES = 72;

function emailError(email: string): string | undefined {
  if (email === '') return 'Enter your email address.';
  if (!EMAIL_PATTERN.test(email)) return 'Enter a valid email address.';
  return undefined;
}

function nameError(name: string): string | undefined {
  if (name === '') return 'Enter your name.';
  if (name.length > MAX_NAME_LENGTH) return `Use at most ${MAX_NAME_LENGTH} characters.`;
  return undefined;
}

function newPasswordError(password: string): string | undefined {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    return 'That password is too long. Use a shorter one.';
  }
  return undefined;
}

/** Login checks only what is needed to ask the server: the password rules belong to registering. */
export function validateLogin(input: { email: string; password: string }) {
  return onlyErrors({
    email: emailError(input.email),
    password: input.password === '' ? 'Enter your password.' : undefined,
  });
}

/** The same rules as the server's register schema. Expects name and email already trimmed. */
export function validateRegister(input: { name: string; email: string; password: string }) {
  return onlyErrors({
    name: nameError(input.name),
    email: emailError(input.email),
    password: newPasswordError(input.password),
  });
}
