import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  categorizeTransactions,
  generateInsights,
  getInsightsHistory,
  askAssistant,
} from '../controllers/aiController.js';

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many AI requests. Please wait a few minutes before trying again.',
  },
});

router.use(requireAuth);
router.use(aiLimiter);

router.post('/categorize', categorizeTransactions);
router.post('/insights', generateInsights);
router.get('/insights/history', getInsightsHistory);
router.post('/ask', askAssistant);

export default router;
