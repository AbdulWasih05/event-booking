import { apiRequest } from './client';
import type { User } from './types';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  name: string;
}

export interface AuthResult {
  user: User;
  token: string;
}

/** POST /auth/register. Rejects with EMAIL_TAKEN (409) or VALIDATION_ERROR (400). */
export function register(input: RegisterInput): Promise<AuthResult> {
  return apiRequest('/auth/register', { method: 'POST', body: input });
}

/** POST /auth/login. Rejects with INVALID_CREDENTIALS (401) for an unknown email or a wrong password. */
export function login(input: LoginInput): Promise<AuthResult> {
  return apiRequest('/auth/login', { method: 'POST', body: input });
}
