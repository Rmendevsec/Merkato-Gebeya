import {

  listVideoComments, postVideoComment, deleteVideoComment,
} from '../controllers/videoController.js';
import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  createVideo, getMyVideos, getAllVideos, deleteVideo, incrementVideoView,
  startLive, endLive, getLiveStreams, getStreamById, joinLive, leaveLive,
  getLiveChat, postLiveChat,
} from '../controllers/videoController.js';
import {
  toggleLike, getLikeStatus, toggleSave, getSaveStatus, listSavedVideos,
} from '../controllers/videoInteractionController.js';

const router = express.Router();

const videoDir = path.join(process.cwd(), 'uploads', 'videos');
if (!fs.existsSync(videoDir)) fs.mkdirSync(videoDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/videos/'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname).toLowerCase() || '.mp4';
    cb(null, `vid-${req.user.id.slice(0, 8)}-${uniqueSuffix}${ext}`);
  },
});

const videoFilter = (req, file, cb) => {
  const allowed = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', 'video/ogg'];
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new Error(`Unsupported video format: ${file.mimetype}`), false);
};

const uploadVideo = multer({
  storage: videoStorage,
  fileFilter: videoFilter,
  limits: {
    fileSize: 500 * 1024 * 1024,
  },
});

/* Public reads */
router.get('/all', getAllVideos);
router.get('/live', getLiveStreams);
router.get('/live/:id', getStreamById);
router.get('/live/:id/chat', getLiveChat);
router.post('/:id/view', incrementVideoView);
router.post('/live/:id/join', joinLive);
router.post('/live/:id/leave', leaveLive);

/* Interactions — likes (optional auth so we can return count even for guests) */
router.get('/:id/likes', (req, res, next) => {
  // Optional auth — decode token if present
  if (req.headers.authorization?.startsWith('Bearer')) {
    return protect(req, res, next);
  }
  next();
}, getLikeStatus);
router.post('/:id/like', protect, toggleLike);

/* Interactions — saves */
router.get('/:id/save', (req, res, next) => {
  if (req.headers.authorization?.startsWith('Bearer')) {
    return protect(req, res, next);
  }
  next();
}, getSaveStatus);
router.post('/:id/save', protect, toggleSave);

/* My saved videos */
router.get('/my-saved', protect, listSavedVideos);

/* Live chat send */
router.post('/live/:id/chat', protect, postLiveChat);

/* Upload */
router.post('/', protect, authorize('CUSTOMER', 'MERCHANT'), uploadVideo.single('video'), createVideo);
router.get('/my-videos', protect, authorize('CUSTOMER', 'MERCHANT'), getMyVideos);
router.delete('/:id', protect, authorize('CUSTOMER', 'MERCHANT', 'ADMIN'), deleteVideo);

/* Live streaming control */
router.post('/live/start', protect, authorize('MERCHANT'), startLive);
router.patch('/live/:id/end', protect, authorize('MERCHANT'), endLive);
/* ---------- Video comments (public read, auth write) ---------- */
router.get('/:id/comments', listVideoComments);
router.post('/:id/comments', protect, postVideoComment);
router.delete('/comments/:commentId', protect, deleteVideoComment);
export default router;