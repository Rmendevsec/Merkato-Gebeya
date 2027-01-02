import { z } from 'zod';
import prisma from '../config/db.js';

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

/* ---------- PRODUCT REVIEWS ---------- */

export const createProductReview = async (req, res) => {
  try {
    const { id: productId } = req.params;
    const customerId = req.user.id;
    const data = reviewSchema.parse(req.body);

    // Must have ordered this product (delivered)
    const hasBought = await prisma.orderItem.findFirst({
      where: {
        productId,
        order: { customerId, status: 'DELIVERED' },
      },
    });

    if (!hasBought) {
      return res.status(403).json({
        message: 'You can only review products you have purchased and received',
      });
    }

    // One review per product per customer
    const existing = await prisma.review.findFirst({
      where: { productId, customerId },
    });
    if (existing) {
      return res.status(400).json({ message: 'You have already reviewed this product' });
    }

    const review = await prisma.review.create({
      data: {
        customerId,
        productId,
        rating: data.rating,
        comment: data.comment || null,
      },
      include: { customer: { select: { phone: true } } },
    });

    // Update product average
    const agg = await prisma.review.aggregate({
      where: { productId },
      _avg: { rating: true },
      _count: true,
    });

    res.status(201).json({ message: 'Review posted', review, avgRating: agg._avg.rating, count: agg._count });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error posting review' });
  }
};

export const listProductReviews = async (req, res) => {
  try {
    const { id: productId } = req.params;
    const reviews = await prisma.review.findMany({
      where: { productId },
      include: { customer: { select: { phone: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const agg = await prisma.review.aggregate({
      where: { productId },
      _avg: { rating: true },
      _count: true,
    });

    res.json({
      count: reviews.length,
      avgRating: agg._avg.rating || 0,
      totalReviews: agg._count,
      reviews,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching reviews' });
  }
};

/* ---------- MERCHANT REVIEWS ---------- */

export const createMerchantReview = async (req, res) => {
  try {
    const { id: merchantProfileId } = req.params;
    const customerId = req.user.id;
    const data = reviewSchema.parse(req.body);

    const hasBought = await prisma.order.findFirst({
      where: { merchantProfileId, customerId, status: 'DELIVERED' },
    });
    if (!hasBought) {
      return res.status(403).json({ message: 'You can only review merchants you have ordered from' });
    }

    const existing = await prisma.review.findFirst({
      where: { merchantProfileId, customerId },
    });
    if (existing) {
      return res.status(400).json({ message: 'You have already reviewed this merchant' });
    }

    const review = await prisma.review.create({
      data: { customerId, merchantProfileId, rating: data.rating, comment: data.comment || null },
      include: { customer: { select: { phone: true } } },
    });

    const agg = await prisma.review.aggregate({
      where: { merchantProfileId },
      _avg: { rating: true },
    });

    // Update merchant rating
    if (agg._avg.rating) {
      await prisma.merchantProfile.update({
        where: { id: merchantProfileId },
        data: { rating: agg._avg.rating },
      });
    }

    res.status(201).json({ message: 'Review posted', review });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const listMerchantReviews = async (req, res) => {
  try {
    const { id: merchantProfileId } = req.params;
    const reviews = await prisma.review.findMany({
      where: { merchantProfileId },
      include: { customer: { select: { phone: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const agg = await prisma.review.aggregate({
      where: { merchantProfileId },
      _avg: { rating: true },
      _count: true,
    });

    res.json({
      count: reviews.length,
      avgRating: agg._avg.rating || 0,
      totalReviews: agg._count,
      reviews,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

/* ---------- DRIVER REVIEWS ---------- */

export const createDriverReview = async (req, res) => {
  try {
    const { id: orderId } = req.params;
    const customerId = req.user.id;
    const data = reviewSchema.parse(req.body);

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.customerId !== customerId) {
      return res.status(403).json({ message: 'Not your order' });
    }
    if (order.status !== 'DELIVERED') {
      return res.status(400).json({ message: 'Can only review after delivery' });
    }
    if (!order.driverId) {
      return res.status(400).json({ message: 'No driver assigned' });
    }

    const existing = await prisma.review.findFirst({
      where: { orderId, customerId },
    });
    if (existing) {
      return res.status(400).json({ message: 'You already reviewed this delivery' });
    }

    const review = await prisma.review.create({
      data: {
        customerId,
        driverId: order.driverId,
        orderId,
        rating: data.rating,
        comment: data.comment || null,
      },
      include: { customer: { select: { phone: true } } },
    });

    // Update driver rating
    const agg = await prisma.review.aggregate({
      where: { driverId: order.driverId },
      _avg: { rating: true },
    });
    if (agg._avg.rating) {
      await prisma.driverProfile.update({
        where: { userId: order.driverId },
        data: { rating: agg._avg.rating },
      });
    }

    res.status(201).json({ message: 'Review posted', review });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const listDriverReviews = async (req, res) => {
  try {
    const { id: driverId } = req.params;
    const reviews = await prisma.review.findMany({
      where: { driverId },
      include: { customer: { select: { phone: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const agg = await prisma.review.aggregate({
      where: { driverId },
      _avg: { rating: true },
      _count: true,
    });
    res.json({
      count: reviews.length,
      avgRating: agg._avg.rating || 0,
      totalReviews: agg._count,
      reviews,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};