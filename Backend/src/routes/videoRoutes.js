import express from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  createVideo,
  getMyVideos,
  getAllVideos,
  deleteVideo,
  incrementVideoView,
  startLive,
  endLive,
  getLiveStreams,
  getStreamById,
  joinLive,
  leaveLive,
  getLiveChat,
  postLiveChat,
} from '../controllers/videoController.js';

const router = express.Router();

/* ---------- Public ---------- */
router.get('/all', getAllVideos);
router.get('/live', getLiveStreams);
router.get('/live/:id', getStreamById);
router.get('/live/:id/chat', getLiveChat);
router.post('/:id/view', incrementVideoView);
router.post('/live/:id/join', joinLive);
router.post('/live/:id/leave', leaveLive);

/* ---------- Authenticated ---------- */
router.post('/live/:id/chat', protect, postLiveChat);

/* ---------- Merchant only ---------- */
router.post('/', protect, authorize('MERCHANT'), createVideo);
router.get('/my-videos', protect, authorize('MERCHANT'), getMyVideos);
router.delete('/:id', protect, authorize('MERCHANT'), deleteVideo);
router.post('/live/start', protect, authorize('MERCHANT'), startLive);
router.patch('/live/:id/end', protect, authorize('MERCHANT'), endLive);

export default router;