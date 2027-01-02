import prisma from '../config/db.js';

/* ---------- LIKES (per-user) ---------- */

export const toggleLike = async (req, res) => {
  try {
    const { id: videoId } = req.params;
    const userId = req.user.id;

    const existing = await prisma.videoLike.findUnique({
      where: { userId_videoId: { userId, videoId } },
    });

    let liked;
    if (existing) {
      await prisma.videoLike.delete({ where: { id: existing.id } });
      liked = false;
    } else {
      await prisma.videoLike.create({ data: { userId, videoId } });
      liked = true;
    }

    const likeCount = await prisma.videoLike.count({ where: { videoId } });

    res.json({ liked, likeCount });
  } catch (error) {
    if (error.code === 'P2003') {
      return res.status(404).json({ message: 'Video not found' });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error toggling like' });
  }
};

export const getLikeStatus = async (req, res) => {
  try {
    const { id: videoId } = req.params;
    const likeCount = await prisma.videoLike.count({ where: { videoId } });
    let liked = false;
    if (req.user) {
      const existing = await prisma.videoLike.findUnique({
        where: { userId_videoId: { userId: req.user.id, videoId } },
      });
      liked = !!existing;
    }
    res.json({ liked, likeCount });
  } catch (error) {
    res.json({ liked: false, likeCount: 0 });
  }
};

/* ---------- SAVE / BOOKMARK ---------- */

export const toggleSave = async (req, res) => {
  try {
    const { id: videoId } = req.params;
    const userId = req.user.id;

    const existing = await prisma.savedVideo.findUnique({
      where: { userId_videoId: { userId, videoId } },
    });

    let saved;
    if (existing) {
      await prisma.savedVideo.delete({ where: { id: existing.id } });
      saved = false;
    } else {
      await prisma.savedVideo.create({ data: { userId, videoId } });
      saved = true;
    }

    res.json({ saved });
  } catch (error) {
    if (error.code === 'P2003') {
      return res.status(404).json({ message: 'Video not found' });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error saving video' });
  }
};

export const getSaveStatus = async (req, res) => {
  try {
    const { id: videoId } = req.params;
    let saved = false;
    if (req.user) {
      const existing = await prisma.savedVideo.findUnique({
        where: { userId_videoId: { userId: req.user.id, videoId } },
      });
      saved = !!existing;
    }
    res.json({ saved });
  } catch {
    res.json({ saved: false });
  }
};

export const listSavedVideos = async (req, res) => {
  try {
    const items = await prisma.savedVideo.findMany({
      where: { userId: req.user.id },
      include: {
        video: {
          include: {
            merchantProfile: { select: { storeName: true } },
            product: { select: { id: true, name: true, price: true, imageUrl: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ count: items.length, items });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error listing saved videos' });
  }
};