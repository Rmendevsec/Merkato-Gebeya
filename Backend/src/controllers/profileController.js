import { z } from 'zod';
import bcrypt from 'bcryptjs';
import prisma from '../config/db.js';

const updateProfileSchema = z.object({
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(10).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).optional(),
});

export const updateProfile = async (req, res) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const userId = req.user.id;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const updates = {};
    if (data.email !== undefined) updates.email = data.email || null;

    // Changing phone or password requires current password
    const needPassword = data.phone && data.phone !== user.phone;
    if (needPassword || data.newPassword) {
      if (!data.currentPassword) {
        return res.status(400).json({
          message: 'Current password required to change phone or password',
        });
      }
      const ok = await bcrypt.compare(data.currentPassword, user.passwordHash);
      if (!ok) return res.status(401).json({ message: 'Current password is incorrect' });
    }

    if (needPassword) {
      const clash = await prisma.user.findFirst({
        where: { phone: data.phone, id: { not: userId } },
      });
      if (clash) return res.status(400).json({ message: 'Phone number already in use' });
      updates.phone = data.phone;
    }

    if (data.newPassword) {
      const salt = await bcrypt.genSalt(10);
      updates.passwordHash = await bcrypt.hash(data.newPassword, salt);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updates,
      select: { id: true, phone: true, email: true, role: true, isVerified: true },
    });

    res.status(200).json({ message: 'Profile updated', user: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error updating profile' });
  }
};

export const getMyStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;

    if (role === 'DRIVER') {
      const driverProfile = await prisma.driverProfile.findUnique({
        where: { userId },
        include: { user: { select: { phone: true, email: true } } },
      });
      const vehicle = await prisma.vehicle.findFirst({ where: { driverId: userId } });
      const activeOrders = await prisma.order.count({
        where: { driverId: userId, status: { in: ['ACCEPTED', 'PICKED_UP'] } },
      });
      const completedOrders = await prisma.order.count({
        where: { driverId: userId, status: 'DELIVERED' },
      });
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const todayOrders = await prisma.order.findMany({
        where: { driverId: userId, status: 'DELIVERED', updatedAt: { gte: today } },
        select: { deliveryFee: true },
      });
      const todayEarnings = todayOrders.reduce((s, o) => s + (o.deliveryFee || 0), 0);

      return res.json({
        role: 'DRIVER',
        profile: driverProfile,
        vehicle,
        stats: {
          activeOrders,
          completedOrders,
          todayEarnings,
          walletBalance: driverProfile?.walletBalance || 0,
          rating: driverProfile?.rating || 5,
          totalDeliveries: driverProfile?.totalDeliveries || 0,
          level: driverProfile?.level || 'BRONZE',
        },
      });
    }

    if (role === 'MERCHANT') {
      const merchantProfile = await prisma.merchantProfile.findUnique({
        where: { userId },
        include: { _count: { select: { products: true, orders: true, videos: true, liveStreams: true } } },
      });
      const revenue = await prisma.order.aggregate({
        where: { merchantProfileId: merchantProfile.id, status: 'DELIVERED' },
        _sum: { totalAmount: true },
      });
      const pendingOrders = await prisma.order.count({
        where: { merchantProfileId: merchantProfile.id, status: 'PENDING' },
      });

      return res.json({
        role: 'MERCHANT',
        profile: merchantProfile,
        stats: {
          products: merchantProfile._count.products,
          orders: merchantProfile._count.orders,
          videos: merchantProfile._count.videos,
          liveStreams: merchantProfile._count.liveStreams,
          pendingOrders,
          totalRevenue: revenue._sum.totalAmount || 0,
          walletBalance: merchantProfile.walletBalance || 0,
        },
      });
    }

    if (role === 'CUSTOMER') {
      const orders = await prisma.order.count({ where: { customerId: userId } });
      const totalSpent = await prisma.order.aggregate({
        where: { customerId: userId, status: 'DELIVERED' },
        _sum: { totalAmount: true },
      });
      const wishlist = await prisma.wishlist.count({ where: { userId } });
      const videos = await prisma.video.count({ where: { uploaderId: userId } });
      const addresses = await prisma.address.count({ where: { userId } });

      return res.json({
        role: 'CUSTOMER',
        stats: {
          orders,
          totalSpent: totalSpent._sum.totalAmount || 0,
          wishlist,
          videos,
          addresses,
        },
      });
    }

    res.json({ role });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching stats' });
  }
};