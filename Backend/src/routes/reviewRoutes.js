import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  createProductReview, listProductReviews,
  createMerchantReview, listMerchantReviews,
  createDriverReview, listDriverReviews,
} from '../controllers/reviewController.js';

const router = express.Router();

/* Public reads */
router.get('/products/:id', listProductReviews);
router.get('/merchants/:id', listMerchantReviews);
router.get('/drivers/:id', listDriverReviews);

/* Customer creates */
router.post('/products/:id', protect, authorize('CUSTOMER'), createProductReview);
router.post('/merchants/:id', protect, authorize('CUSTOMER'), createMerchantReview);
router.post('/orders/:id/driver', protect, authorize('CUSTOMER'), createDriverReview);

export default router;