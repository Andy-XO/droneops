import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { createAuthLimiter } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { loginBody, registerBody } from '../schemas/authSchemas.js';

export const createAuthRouter = ({ attemptLimit }) => {
  const router = Router();

  router.post(
    '/register',
    createAuthLimiter(attemptLimit),
    validate({ body: registerBody }),
    auth.register,
  );
  router.post('/login', createAuthLimiter(attemptLimit), validate({ body: loginBody }), auth.login);
  router.post('/logout', auth.logout);
  router.get('/me', requireAuth, auth.me);

  return router;
};
