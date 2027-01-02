import { z } from 'zod';
import path from 'path';
import fs from 'fs';
import prisma from '../config/db.js';

/* ---------- Schemas ---------- */

const videoSchema = z.object({
  title: z.string().min(2, 'Title is required').max(120),
  description: z.string().max(500).optional(),
  url: z.string().url('Must be a valid URL'),
  thumbnailUrl: z.string().url().optional().or(z.literal('')),
  productId: z.string().uuid().optional().nullable(),
});

const liveSchema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  streamUrl: z.string().url('Must be a valid stream URL'),
  thumbnailUrl: z.string().url().optional().or(z.literal('')),
});

/* ---------- Helper: extract merchant profile ---------- */

const getMerchantProfile = async (userId) => {
  const profile = await prisma.merchantProfile.findUnique({ where: { userId } });
  if (!profile) throw { status: 404, message: 'Merchant profile not found' };
  if (!profile.isApproved) throw { status: 403, message: 'Complete KYC before posting videos or going live' };
  return profile;
};

export const createVideo = async (req, res) => {
  try {
    const role = req.user.role;
    const isMultipart = req.is('multipart/form-data');

    // If multipart: form fields are strings, file is in req.file
    // If JSON: body is already parsed
    const body = isMultipart
      ? {
          title: req.body?.title,
          description: req.body?.description,
          url: req.body?.url,
          thumbnailUrl: req.body?.thumbnailUrl,
          productId: req.body?.productId || undefined,
        }
      : req.body || {};

    // Determine the video URL — either from file upload or provided URL
    let videoUrl = body.url;
    if (req.file) {
      // Store relative path — served by express static at /uploads
      videoUrl = `/uploads/videos/${req.file.filename}`;
    }

    if (!videoUrl) {
      return res.status(400).json({
        message: 'Either provide a video URL or upload a video file',
      });
    }

    // Validate title at minimum
    if (!body.title || body.title.trim().length < 2) {
      return res.status(400).json({ message: 'Title is required (min 2 characters)' });
    }

    // Validate that either it's a valid URL or it's our upload path
    const isUploadPath = videoUrl.startsWith('/uploads/');
    if (!isUploadPath) {
      try {
        new URL(videoUrl);
      } catch {
        return res.status(400).json({
          message: 'Video URL must be a valid URL or an uploaded file',
        });
      }
    }

    if (role !== 'CUSTOMER' && role !== 'MERCHANT') {
      return res.status(403).json({ message: 'Only customers and merchants can upload videos' });
    }

    // Merchant KYC check
    let merchantProfileId = null;
    if (role === 'MERCHANT') {
      const profile = await prisma.merchantProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (!profile) return res.status(404).json({ message: 'Merchant profile not found' });
      if (!profile.isApproved) {
        return res.status(403).json({ message: 'Complete KYC before posting videos' });
      }
      merchantProfileId = profile.id;
    }

    // Optional product link
    if (body.productId) {
      const product = await prisma.product.findUnique({ where: { id: body.productId } });
      if (!product) return res.status(404).json({ message: 'Product not found' });
      if (role === 'MERCHANT' && product.merchantProfileId !== merchantProfileId) {
        return res.status(403).json({ message: 'You can only link videos to your own products' });
      }
    }

    const video = await prisma.video.create({
      data: {
        uploaderId: req.user.id,
        uploaderRole: role,
        merchantProfileId,
        title: body.title.trim(),
        description: body.description?.trim() || null,
        url: videoUrl,
        thumbnailUrl: body.thumbnailUrl?.trim() || null,
        productId: body.productId || null,
      },
    });

    res.status(201).json({ message: 'Video uploaded', video });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
  if (error.code === 'LIMIT_FILE_SIZE') {
  return res.status(400).json({
    message: 'Video too large. Maximum size is 500 MB.',
  });
}
if (error.code === 'LIMIT_UNEXPECTED_FILE') {
  return res.status(400).json({
    message: 'Unexpected file field. The video must be uploaded in the "video" field.',
  });
}
    console.error(error);
    res.status(500).json({ message: 'Server error creating video' });
  }
};

export const getMyVideos = async (req, res) => {
  try {
    const videos = await prisma.video.findMany({
      where: { uploaderId: req.user.id },
      include: { product: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ count: videos.length, videos });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching videos' });
  }
};


export const getAllVideos = async (req, res) => {
  try {
    const videos = await prisma.video.findMany({
      where: { isActive: true },
      include: {
        merchantProfile: { select: { storeName: true, id: true } },
        product: {
          select: {
            id: true, name: true, price: true, stock: true,
            imageUrl: true, images: true,
            merchantProfileId: true,
            merchantProfile: { select: { storeName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    // Count likes — silently fall back to 0 if VideoLike model isn't ready
    let likeMap = {};
    try {
      const videoIds = videos.map((v) => v.id);
      if (videoIds.length > 0) {
        const counts = await prisma.videoLike.groupBy({
          by: ['videoId'],
          where: { videoId: { in: videoIds } },
          _count: true,
        });
        likeMap = Object.fromEntries(counts.map((c) => [c.videoId, c._count]));
      }
    } catch {
      likeMap = {}; // Prisma VideoLike not generated yet
    }

    const mapped = videos.map((v) => ({
      ...v,
      likeCount: likeMap[v.id] || 0,
    }));

    res.status(200).json({ count: mapped.length, videos: mapped });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching videos' });
  }
};

export const deleteVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const video = await prisma.video.findUnique({ where: { id } });
    if (!video) return res.status(404).json({ message: 'Video not found' });

    if (video.uploaderId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ message: 'You can only delete your own videos' });
    }

    // Clean up uploaded file if it's a local file
    if (video.url?.startsWith('/uploads/videos/')) {
      const filePath = path.join(process.cwd(), video.url);
      fs.promises.unlink(filePath).catch(() => {}); // silent fail if missing
    }

    await prisma.video.delete({ where: { id } });
    res.status(200).json({ message: 'Video deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error deleting video' });
  }
};

/* ---------- LIVE STREAMS ---------- */

export const startLive = async (req, res) => {
  try {
    const profile = await getMerchantProfile(req.user.id);
    const data = liveSchema.parse(req.body);

    // End any existing live for this merchant
    await prisma.liveStream.updateMany({
      where: { merchantProfileId: profile.id, status: 'LIVE' },
      data: { status: 'ENDED', endedAt: new Date() },
    });

    const stream = await prisma.liveStream.create({
      data: {
        merchantProfileId: profile.id,
        title: data.title,
        description: data.description,
        streamUrl: data.streamUrl,
        thumbnailUrl: data.thumbnailUrl || null,
      },
    });

    res.status(201).json({ message: 'You are live!', stream });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    if (error.status) return res.status(error.status).json({ message: error.message });
    console.error(error);
    res.status(500).json({ message: 'Server error starting live' });
  }
};

export const endLive = async (req, res) => {
  try {
    const { id } = req.params;
    const profile = await prisma.merchantProfile.findUnique({ where: { userId: req.user.id } });
    if (!profile) return res.status(404).json({ message: 'Merchant profile not found' });

    const stream = await prisma.liveStream.findUnique({ where: { id } });
    if (!stream || stream.merchantProfileId !== profile.id) {
      return res.status(404).json({ message: 'Stream not found' });
    }

    const updated = await prisma.liveStream.update({
      where: { id },
      data: { status: 'ENDED', endedAt: new Date() },
    });

    res.status(200).json({ message: 'Live ended', stream: updated });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error ending live' });
  }
};

export const getLiveStreams = async (req, res) => {
  try {
    const streams = await prisma.liveStream.findMany({
      where: { status: 'LIVE' },
      include: { merchantProfile: { select: { storeName: true } } },
      orderBy: { startedAt: 'desc' },
    });
    res.status(200).json({ count: streams.length, streams });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching live streams' });
  }
};

export const incrementVideoView = async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.video.update({
      where: { id },
      data: { views: { increment: 1 } },
    });
    res.status(200).json({ ok: true });
  } catch (error) {
    // Silent fail — don't block UI
    res.status(200).json({ ok: false });
  }
};

/* ---------- LIVE VIEWER TRACKING ---------- */

export const joinLive = async (req, res) => {
  try {
    const { id } = req.params;
    const stream = await prisma.liveStream.findUnique({ where: { id } });
    if (!stream || stream.status !== 'LIVE') {
      return res.status(404).json({ message: 'Stream not live' });
    }
    await prisma.liveStream.update({
      where: { id },
      data: { viewerCount: { increment: 1 } },
    });
    res.status(200).json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const leaveLive = async (req, res) => {
  try {
    const { id } = req.params;
    const stream = await prisma.liveStream.findUnique({ where: { id } });
    if (!stream) return res.status(200).json({ ok: false });

    await prisma.liveStream.update({
      where: { id },
      data: { viewerCount: { decrement: 1 } },
    }).catch(() => {});
    res.status(200).json({ ok: true });
  } catch (error) {
    res.status(200).json({ ok: false });
  }
};

/* ---------- LIVE CHAT ---------- */

export const getLiveChat = async (req, res) => {
  try {
    const { id } = req.params;
    const messages = await prisma.liveChatMessage.findMany({
      where: { streamId: id },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
    res.status(200).json({ count: messages.length, messages });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error loading chat' });
  }
};

export const postLiveChat = async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body || {};

    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Message is required' });
    }
    if (message.length > 500) {
      return res.status(400).json({ message: 'Message too long (max 500)' });
    }

    const stream = await prisma.liveStream.findUnique({ where: { id } });
    if (!stream) return res.status(404).json({ message: 'Stream not found' });
    if (stream.status !== 'LIVE') {
      return res.status(400).json({ message: 'Stream has ended' });
    }
const user = await prisma.user.findUnique({
  where: { id: req.user.id },
  select: {
    phone: true,
    role: true,
    name: true,
    merchantProfile: { select: { storeName: true } },
  },
});

const userName = displayName(user);

    const created = await prisma.liveChatMessage.create({
      data: {
        streamId: id,
        userId: req.user.id,
        userName,
        message: message.trim(),
      },
    });

    res.status(201).json({ message: 'Sent', chat: created });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error sending chat' });
  }
};

/* ---------- ENHANCED getStreamById with merchant products ---------- */

export const getStreamById = async (req, res) => {
  try {
    const { id } = req.params;
    const stream = await prisma.liveStream.findUnique({
      where: { id },
      include: {
        merchantProfile: {
          select: {
            id: true,
            storeName: true,
            rating: true,
            products: {
              where: { isActive: true, stock: { gt: 0 } },
              take: 12,
              select: {
                id: true,
                name: true,
                price: true,
                imageUrl: true,
                stock: true,
                category: true,
              },
              orderBy: { createdAt: 'desc' },
            },
          },
        },
      },
    });

    if (!stream) return res.status(404).json({ message: 'Stream not found' });

    res.status(200).json(stream);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching stream' });
  }
};
/* ============================================================
   VIDEO COMMENTS
   ============================================================ */

export const listVideoComments = async (req, res) => {
  try {
    const { id: videoId } = req.params;
    const comments = await prisma.videoComment.findMany({
      where: { videoId },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    res.json({ count: comments.length, comments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error loading comments' });
  }
};

export const postVideoComment = async (req, res) => {
  try {
    const { id: videoId } = req.params;
    const { message } = req.body || {};

    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Message is required' });
    }
    if (message.length > 500) {
      return res.status(400).json({ message: 'Message too long (max 500)' });
    }

    const video = await prisma.video.findUnique({ where: { id: videoId } });
    if (!video) return res.status(404).json({ message: 'Video not found' });

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        phone: true,
        role: true,
        name: true,
        merchantProfile: { select: { storeName: true } },
      },
    });

    const userName = displayName(user);

    const comment = await prisma.videoComment.create({
      data: {
        videoId,
        userId: req.user.id,
        userName,
        userRole: user.role,
        message: message.trim(),
      },
    });

    res.status(201).json({ message: 'Comment posted', comment });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error posting comment' });
  }
};

export const deleteVideoComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const comment = await prisma.videoComment.findUnique({ where: { id: commentId } });
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    if (comment.userId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Not allowed' });
    }

    await prisma.videoComment.delete({ where: { id: commentId } });
    res.json({ message: 'Comment deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

/* ---------- Display name helper ---------- */

function displayName(user) {
  if (!user) return 'Guest';
  if (user.role === 'MERCHANT') {
    const s = user.merchantProfile?.storeName || '';
    if (s && !s.startsWith('Store-+')) return s;
    return 'Merchant';
  }
  if (user.role === 'DRIVER') {
    return user.name || `Driver ${user.phone.slice(-4)}`;
  }
  if (user.name) return user.name;
  return `Customer ${user.phone.slice(-4)}`;
}