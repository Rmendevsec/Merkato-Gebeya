import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { listNotifications, markAsRead, markAllRead } from '../controllers/notificationController.js';

const router = express.Router();
router.use(protect);

router.get('/', listNotifications);
router.post('/:id/read', markAsRead);
router.post('/read-all', markAllRead);

export default router;