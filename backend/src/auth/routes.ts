import { Router } from 'express';
import { validate } from '../shared/validate';
import { createAuthController } from './controller';
import { loginSchema, registerSchema } from './schemas';
import type { AuthService } from './service';

export function createAuthRoutes(authService: AuthService): Router {
  const controller = createAuthController(authService);
  const router = Router();

  router.post('/register', validate({ body: registerSchema }), controller.register);
  router.post('/login', validate({ body: loginSchema }), controller.login);

  return router;
}
