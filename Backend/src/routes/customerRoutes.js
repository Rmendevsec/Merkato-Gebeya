import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  listAddresses, createAddress, updateAddress, deleteAddress,
} from '../controllers/addressController.js';
import { listWishlist, toggleWishlist } from '../controllers/wishlistController.js';

const router = express.Router();
router.use(protect, authorize('CUSTOMER'));

// Addresses
router.get('/addresses', listAddresses);
router.post('/addresses', createAddress);
router.patch('/addresses/:id', updateAddress);
router.delete('/addresses/:id', deleteAddress);

// Wishlist
router.get('/wishlist', listWishlist);
router.post('/wishlist/:productId', toggleWishlist);

export default router;