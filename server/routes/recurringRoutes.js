import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  listRecurring,
  createRecurring,
  updateRecurring,
  deleteRecurring,
} from '../controllers/recurringController.js';

const router = Router();

router.use(requireAuth);

router.get('/', listRecurring);
router.post('/', createRecurring);
router.put('/:id', updateRecurring);
router.delete('/:id', deleteRecurring);

export default router;
