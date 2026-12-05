import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  listCategories,
  addCustomCategory,
  deleteCustomCategory,
} from '../controllers/categoryController.js';

const router = Router();

router.use(requireAuth);

router.get('/', listCategories);
router.post('/', addCustomCategory);
router.delete('/', deleteCustomCategory);

export default router;
