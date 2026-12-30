import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  getPendingKYC,
  reviewKYC,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  getAdminStats,
  getAllOrders,
  getAllPayouts,
  processPayout,
} from '../controllers/adminController.js';

const router = express.Router();
router.use(protect, authorize('ADMIN'));

// Stats
router.get('/stats', getAdminStats);

// KYC
router.get('/kyc/pending', getPendingKYC);
router.patch('/kyc/:kycId/review', reviewKYC);

// Users
router.get('/users', getUsers);
router.post('/users', createUser);
router.patch('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

// Orders
router.get('/orders', getAllOrders);

// Payouts
router.get('/payouts', getAllPayouts);
router.patch('/payouts/:id', processPayout);

export default router;