import type { RequestHandler } from 'express';
import type { LoginInput, RegisterInput } from './schemas';
import type { AuthService } from './service';

export function createAuthController(authService: AuthService) {
  const register: RequestHandler = async (_req, res) => {
    const input = res.locals.validated.body as RegisterInput;
    res.status(201).json(await authService.register(input));
  };

  const login: RequestHandler = async (_req, res) => {
    const input = res.locals.validated.body as LoginInput;
    res.json(await authService.login(input));
  };

  return { register, login };
}
