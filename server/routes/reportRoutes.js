import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  getMonthlyReport,
  getCategoriesReport,
  getComparisonReport,
  exportReport,
} from '../controllers/reportController.js';

const router = Router();

router.use(requireAuth);

router.get('/monthly', getMonthlyReport);
router.get('/categories', getCategoriesReport);
router.get('/comparison', getComparisonReport);
router.get('/export', exportReport);

export default router;
