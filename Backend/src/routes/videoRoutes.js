import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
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


const videoDir = path.join(process.cwd(), 'uploads', 'videos');
if (!fs.existsSync(videoDir)) {
  fs.mkdirSync(videoDir, { recursive: true });
}

const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/videos/'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname).toLowerCase() || '.mp4';
    cb(null, `vid-${req.user.id.slice(0, 8)}-${uniqueSuffix}${ext}`);
  },
});

const videoFilter = (req, file, cb) => {
  const allowed = [
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-matroska',
    'video/ogg',
  ];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported video format: ${file.mimetype}. Use MP4, WebM, or MOV.`), false);
  }
};

const uploadVideo = multer({
  storage: videoStorage,
  fileFilter: videoFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100 MB max
  },
});

/* ---------- Public ---------- */
router.get('/all', getAllVideos);
router.get('/live', getLiveStreams);
router.get('/live/:id', getStreamById);
router.get('/live/:id/chat', getLiveChat);
router.post('/:id/view', incrementVideoView);
router.post('/live/:id/join', joinLive);
router.post('/live/:id/leave', leaveLive);

router.post('/live/:id/chat', protect, postLiveChat);

router.post(
  '/',
  protect,
  authorize('CUSTOMER', 'MERCHANT'),
  uploadVideo.single('video'),
  createVideo
);
router.get('/my-videos', protect, authorize('CUSTOMER', 'MERCHANT'), getMyVideos);
router.delete('/:id', protect, authorize('CUSTOMER', 'MERCHANT', 'ADMIN'), deleteVideo);

router.post('/live/start', protect, authorize('MERCHANT'), startLive);
router.patch('/live/:id/end', protect, authorize('MERCHANT'), endLive);

export default router;