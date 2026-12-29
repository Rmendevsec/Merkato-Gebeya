import prisma from '../config/db.js';

export const listWishlist = async (req, res) => {
  try {
    const items = await prisma.wishlist.findMany({
      where: { userId: req.user.id },
      include: {
        product: {
          include: { merchantProfile: { select: { storeName: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ count: items.length, items });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const toggleWishlist = async (req, res) => {
  try {
    const { productId } = req.params;
    const existing = await prisma.wishlist.findUnique({
      where: { userId_productId: { userId: req.user.id, productId } },
    });
    if (existing) {
      await prisma.wishlist.delete({ where: { id: existing.id } });
      return res.json({ message: 'Removed from wishlist', added: false });
    }
    await prisma.wishlist.create({
      data: { userId: req.user.id, productId },
    });
    res.json({ message: 'Added to wishlist', added: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};