import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { updateProfile, getMyStats } from '../controllers/profileController.js';

const router = express.Router();
router.use(protect);

router.patch('/', updateProfile);
router.get('/stats', getMyStats);

export default router;