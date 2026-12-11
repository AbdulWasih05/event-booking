import type { RequestHandler } from 'express';
import { validated } from '../shared/validate';
import type { LoginInput, RegisterInput } from './schemas';
import type { AuthService } from './service';

export function createAuthController(authService: AuthService) {
  const register: RequestHandler = async (_req, res) => {
    const { body } = validated<{ body: RegisterInput }>(res);
    res.status(201).json(await authService.register(body));
  };

  const login: RequestHandler = async (_req, res) => {
    const { body } = validated<{ body: LoginInput }>(res);
    res.json(await authService.login(body));
  };

  return { register, login };
}
