import { z } from 'zod';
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

/* ---------- VIDEOS ---------- */

export const createVideo = async (req, res) => {
  try {
    const profile = await getMerchantProfile(req.user.id);
    const data = videoSchema.parse(req.body);

    // If productId provided, verify ownership
    if (data.productId) {
      const product = await prisma.product.findUnique({ where: { id: data.productId } });
      if (!product || product.merchantProfileId !== profile.id) {
        return res.status(403).json({ message: 'You can only link videos to your own products' });
      }
    }

    const video = await prisma.video.create({
      data: {
        merchantProfileId: profile.id,
        title: data.title,
        description: data.description,
        url: data.url,
        thumbnailUrl: data.thumbnailUrl || null,
        productId: data.productId || null,
      },
    });

    res.status(201).json({ message: 'Video added', video });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    if (error.status) return res.status(error.status).json({ message: error.message });
    console.error(error);
    res.status(500).json({ message: 'Server error creating video' });
  }
};

export const getMyVideos = async (req, res) => {
  try {
    const profile = await prisma.merchantProfile.findUnique({ where: { userId: req.user.id } });
    if (!profile) return res.status(404).json({ message: 'Merchant profile not found' });

    const videos = await prisma.video.findMany({
      where: { merchantProfileId: profile.id },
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
        merchantProfile: { select: { storeName: true } },
        product: {
          select: {
            id: true,
            name: true,
            price: true,
            stock: true,
            imageUrl: true,
            merchantProfileId: true,
            merchantProfile: { select: { storeName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.status(200).json({ count: videos.length, videos });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching videos' });
  }
};

export const deleteVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const profile = await prisma.merchantProfile.findUnique({ where: { userId: req.user.id } });
    if (!profile) return res.status(404).json({ message: 'Merchant profile not found' });

    const video = await prisma.video.findUnique({ where: { id } });
    if (!video || video.merchantProfileId !== profile.id) {
      return res.status(404).json({ message: 'Video not found' });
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

export const getStreamById = async (req, res) => {
  try {
    const { id } = req.params;
    const stream = await prisma.liveStream.findUnique({
      where: { id },
      include: { merchantProfile: { select: { storeName: true } } },
    });
    if (!stream) return res.status(404).json({ message: 'Stream not found' });

    // Increment viewer count if still live
    if (stream.status === 'LIVE') {
      await prisma.liveStream.update({
        where: { id },
        data: { viewerCount: { increment: 1 } },
      });
    }

    res.status(200).json(stream);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching stream' });
  }
};
