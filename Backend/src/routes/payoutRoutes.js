import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { requestPayout, listPayouts } from '../controllers/payoutController.js';

const router = express.Router();
router.use(protect, authorize('DRIVER', 'MERCHANT'));

router.post('/', requestPayout);
router.get('/', listPayouts);

export default router;