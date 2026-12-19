import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  getPendingKYC,
  reviewKYC,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
} from '../controllers/adminController.js';

const router = express.Router();
router.use(protect, authorize('ADMIN'));

// KYC
router.get('/kyc/pending', getPendingKYC);
router.patch('/kyc/:kycId/review', reviewKYC);

// Users CRUD
router.get('/users', getUsers);
router.post('/users', createUser);
router.patch('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

export default router;