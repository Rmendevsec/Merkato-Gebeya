import { z } from 'zod';
import bcrypt from 'bcryptjs';
import prisma from '../config/db.js';

/* ---------- Schemas ---------- */

const reviewSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  rejectionReason: z.string().optional(),
});

const updateUserSchema = z.object({
  phone: z.string().min(10).optional(),
  email: z.string().email().optional().or(z.literal('')),
  role: z.enum(['CUSTOMER', 'MERCHANT', 'DRIVER', 'ADMIN']).optional(),
  isVerified: z.boolean().optional(),
  newPassword: z.string().min(8).optional(),
});

const createUserSchema = z.object({
  phone: z.string().min(10, 'Phone must be at least 10 digits'),
  email: z.string().email().optional().or(z.literal('')),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['CUSTOMER', 'MERCHANT', 'DRIVER', 'ADMIN']),
  isVerified: z.boolean().optional(),
});

/* ---------- KYC ---------- */

export const getPendingKYC = async (req, res) => {
  try {
    const pendingProfiles = await prisma.kYCProfile.findMany({
      where: { status: 'PENDING' },
      include: { user: { select: { id: true, phone: true, email: true, role: true } } }
    });
    res.status(200).json({ count: pendingProfiles.length, profiles: pendingProfiles });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching pending KYC' });
  }
};

export const reviewKYC = async (req, res) => {
  try {
    const { kycId } = req.params;
    const validatedData = reviewSchema.parse(req.body);

    const kycProfile = await prisma.kYCProfile.findUnique({
      where: { id: kycId },
      include: { user: true }
    });

    if (!kycProfile) return res.status(404).json({ message: 'KYC Profile not found' });
    if (kycProfile.status !== 'PENDING') return res.status(400).json({ message: 'Already reviewed.' });

    const updatedKYC = await prisma.kYCProfile.update({
      where: { id: kycId },
      data: {
        status: validatedData.status,
        rejectionReason: validatedData.status === 'REJECTED' ? validatedData.rejectionReason : null,
      }
    });

    if (validatedData.status === 'APPROVED') {
      await prisma.user.update({
        where: { id: kycProfile.userId },
        data: { isVerified: true }
      });

      if (kycProfile.user.role === 'MERCHANT') {
        await prisma.merchantProfile.upsert({
          where: { userId: kycProfile.userId },
          update: { isApproved: true },
          create: {
            userId: kycProfile.userId,
            storeName: `Store-${kycProfile.user.phone}`,
            isApproved: true
          }
        });
      }
    }

    res.status(200).json({
      message: `KYC profile successfully ${validatedData.status.toLowerCase()}`,
      kycStatus: updatedKYC.status
    });

  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ message: 'Validation error', details: error.errors });
    console.error(error);
    res.status(500).json({ message: 'Server error during KYC review' });
  }
};

/* ---------- Users ---------- */

export const getUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        phone: true,
        email: true,
        role: true,
        isVerified: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ count: users.length, users });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching users' });
  }
};

export const createUser = async (req, res) => {
  try {
    const validatedData = createUserSchema.parse(req.body);

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: validatedData.phone },
          validatedData.email ? { email: validatedData.email } : { id: '__never__' },
        ],
      },
    });

    if (existingUser) {
      return res.status(400).json({ message: 'User with this phone or email already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(validatedData.password, salt);

    const user = await prisma.user.create({
      data: {
        phone: validatedData.phone,
        email: validatedData.email || null,
        passwordHash,
        role: validatedData.role,
        isVerified: validatedData.isVerified ?? false,
      },
      select: {
        id: true,
        phone: true,
        email: true,
        role: true,
        isVerified: true,
        createdAt: true,
      },
    });

    if (validatedData.role === 'MERCHANT') {
      await prisma.merchantProfile.create({
        data: {
          userId: user.id,
          storeName: `Store-${validatedData.phone}`,
          isApproved: validatedData.isVerified ?? false,
        },
      });
    } else if (validatedData.role === 'DRIVER') {
      await prisma.driverProfile.create({
        data: {
          userId: user.id,
          isOnline: false,
        },
      });
    }

    res.status(201).json({
      message: `${validatedData.role} created successfully`,
      user,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error creating user' });
  }
};

export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const data = updateUserSchema.parse(req.body);

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return res.status(404).json({ message: 'User not found' });

    if (target.role === 'ADMIN' && data.role && data.role !== 'ADMIN') {
      const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
      if (adminCount <= 1) {
        return res.status(400).json({ message: 'Cannot demote the last admin account' });
      }
    }

    if (target.id === req.user.id && data.role && data.role !== 'ADMIN') {
      return res.status(400).json({ message: 'You cannot change your own admin role' });
    }

    if (data.phone || data.email !== undefined) {
      const clash = await prisma.user.findFirst({
        where: {
          id: { not: id },
          OR: [
            data.phone ? { phone: data.phone } : { id: '__never__' },
            data.email ? { email: data.email } : { id: '__never__' },
          ],
        },
      });
      if (clash) {
        return res.status(400).json({ message: 'Phone or email already in use' });
      }
    }

    const update = {};
    if (data.phone !== undefined) update.phone = data.phone;
    if (data.email !== undefined) update.email = data.email || null;
    if (data.role !== undefined) update.role = data.role;
    if (data.isVerified !== undefined) update.isVerified = data.isVerified;

    if (data.newPassword) {
      const salt = await bcrypt.genSalt(10);
      update.passwordHash = await bcrypt.hash(data.newPassword, salt);
    }

    const user = await prisma.user.update({
      where: { id },
      data: update,
      select: {
        id: true,
        phone: true,
        email: true,
        role: true,
        isVerified: true,
        createdAt: true,
      },
    });

    res.status(200).json({ message: 'User updated', user });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error updating user' });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (id === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return res.status(404).json({ message: 'User not found' });

    if (target.role === 'ADMIN') {
      const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
      if (adminCount <= 1) {
        return res.status(400).json({ message: 'Cannot delete the last admin' });
      }
    }

    let orderCount = 0;
    try {
      orderCount = await prisma.order.count({ where: { customerId: id } });
    } catch {
      orderCount = 0;
    }

    if (orderCount > 0) {
      return res.status(400).json({
        message: `User has ${orderCount} order(s). Deactivate instead of deleting to preserve order history.`,
      });
    }

    await prisma.$transaction(async (tx) => {
      try { await tx.driverProfile.deleteMany({ where: { userId: id } }); } catch {}
      try { await tx.merchantProfile.deleteMany({ where: { userId: id } }); } catch {}
      try { await tx.kYCProfile.deleteMany({ where: { userId: id } }); } catch {}
      try { await tx.vehicle.deleteMany({ where: { driverId: id } }); } catch {}
      await tx.user.delete({ where: { id } });
    });

    res.status(200).json({ message: 'User deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error deleting user' });
  }
};
/* ---------- PLATFORM STATS ---------- */

export const getAdminStats = async (req, res) => {
  try {
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalProducts,
      totalOrders,
      pendingKYC,
      pendingPayouts,
      revenue,
      todayOrders,
      todayRevenue,
      weekOrders,
      weekRevenue,
      recentOrders,
      usersByRole,
      ordersByStatus,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.product.count({ where: { isActive: true } }),
      prisma.order.count(),
      prisma.kYCProfile.count({ where: { status: 'PENDING' } }),
      prisma.payoutRequest.count({ where: { status: 'PENDING' } }),
      prisma.order.aggregate({
        where: { status: 'DELIVERED' },
        _sum: { totalAmount: true },
      }),
      prisma.order.count({ where: { createdAt: { gte: since24h } } }),
      prisma.order.aggregate({
        where: { status: 'DELIVERED', createdAt: { gte: since24h } },
        _sum: { totalAmount: true },
      }),
      prisma.order.count({ where: { createdAt: { gte: since7d } } }),
      prisma.order.aggregate({
        where: { status: 'DELIVERED', createdAt: { gte: since7d } },
        _sum: { totalAmount: true },
      }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { phone: true } },
          merchantProfile: { select: { storeName: true } },
        },
      }),
      prisma.user.groupBy({ by: ['role'], _count: true }),
      prisma.order.groupBy({ by: ['status'], _count: true }),
    ]);

    res.json({
      users: {
        total: totalUsers,
        byRole: Object.fromEntries(usersByRole.map((r) => [r.role, r._count])),
      },
      products: totalProducts,
      orders: {
        total: totalOrders,
        today: todayOrders,
        week: weekOrders,
        byStatus: Object.fromEntries(ordersByStatus.map((r) => [r.status, r._count])),
      },
      revenue: {
        total: revenue._sum.totalAmount || 0,
        today: todayRevenue._sum.totalAmount || 0,
        week: weekRevenue._sum.totalAmount || 0,
      },
      pendingKYC,
      pendingPayouts,
      recentOrders,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching stats' });
  }
};

/* ---------- ALL ORDERS ---------- */

export const getAllOrders = async (req, res) => {
  try {
    const { status, search } = req.query;
    const where = {};
    if (status && status !== 'ALL') where.status = status;

    const orders = await prisma.order.findMany({
      where,
      include: {
        customer: { select: { phone: true, email: true } },
        merchantProfile: { select: { storeName: true } },
        driver: { select: { phone: true } },
        items: {
          include: { product: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const filtered = search
      ? orders.filter(
          (o) =>
            o.id.toLowerCase().includes(search.toLowerCase()) ||
            (o.customer?.phone || '').includes(search) ||
            (o.merchantProfile?.storeName || '').toLowerCase().includes(search.toLowerCase())
        )
      : orders;

    res.json({ count: filtered.length, orders: filtered });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching orders' });
  }
};

/* ---------- PAYOUTS ---------- */

export const getAllPayouts = async (req, res) => {
  try {
    const payouts = await prisma.payoutRequest.findMany({
      include: {
        user: { select: { phone: true, email: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ count: payouts.length, payouts });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching payouts' });
  }
};

export const processPayout = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, rejectionReason } = req.body || {};

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    if (status === 'REJECTED' && !rejectionReason?.trim()) {
      return res.status(400).json({ message: 'Rejection reason required' });
    }

    const payout = await prisma.payoutRequest.findUnique({
      where: { id },
      include: { user: { select: { role: true } } },
    });
    if (!payout) return res.status(404).json({ message: 'Payout not found' });
    if (payout.status !== 'PENDING') {
      return res.status(400).json({ message: 'Already processed' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.payoutRequest.update({
        where: { id },
        data: {
          status,
          rejectionReason: status === 'REJECTED' ? rejectionReason.trim() : null,
          processedAt: new Date(),
        },
      });

      if (status === 'APPROVED') {
        if (payout.user.role === 'DRIVER') {
          await tx.driverProfile.update({
            where: { userId: payout.userId },
            data: { walletBalance: { decrement: payout.amount } },
          });
        } else if (payout.user.role === 'MERCHANT') {
          await tx.merchantProfile.update({
            where: { userId: payout.userId },
            data: { walletBalance: { decrement: payout.amount } },
          });
        }
      }
    });

    res.json({ message: `Payout ${status.toLowerCase()}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error processing payout' });
  }
};