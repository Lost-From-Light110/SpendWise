import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  getDashboardSummary,
  getDashboardTrends,
  getDashboardCategoryBreakdown,
  getRecentTransactions,
} from '../controllers/dashboardController.js';

const router = Router();

router.use(requireAuth);

router.get('/summary', getDashboardSummary);
router.get('/trends', getDashboardTrends);
router.get('/category-breakdown', getDashboardCategoryBreakdown);
router.get('/recent-transactions', getRecentTransactions);

export default router;
