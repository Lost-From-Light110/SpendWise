import { Router } from 'express';
import rateLimit from 'express-rate-limit';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
  },
});

const notImplemented = (endpoint) => (_req, res) => {
  res.status(501).json({
    success: false,
    message: `${endpoint} will be implemented in Milestone 2 (Authentication & Database).`,
  });
};

router.post('/register', authLimiter, notImplemented('POST /api/auth/register'));
router.post('/login', authLimiter, notImplemented('POST /api/auth/login'));
router.post('/logout', notImplemented('POST /api/auth/logout'));
router.get('/me', notImplemented('GET /api/auth/me'));

export default router;
