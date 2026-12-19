import { z } from 'zod';
import prisma from '../config/db.js';

const checkoutSchema = z.object({
  merchantProfileId: z.string().uuid(),
  deliveryAddress: z.string().min(5),
  items: z.array(
    z.object({
      productId: z.string().uuid(),
      quantity: z.number().int().positive(),
    })
  ).min(1, "Cart cannot be empty"),
});


export const createOrder = async (req, res) => {
  try {
    const customerId = req.user.id;
    const data = checkoutSchema.parse(req.body);
    const order = await prisma.$transaction(async (tx) => {
      let totalAmount = 0; const items = [];
      for (const it of data.items) {
        const p = await tx.product.findUnique({ where: { id: it.productId } });
        if (!p || !p.isActive) throw new HttpError(404, 'A product in your cart is no longer available');
        if (p.merchantProfileId !== data.merchantProfileId) throw new HttpError(400, `${p.name} does not belong to this merchant`);
        const r = await tx.product.updateMany({ where: { id: p.id, stock: { gte: it.quantity } }, data: { stock: { decrement: it.quantity } } });
        if (r.count === 0) throw new HttpError(400, `Not enough stock for ${p.name}`);
        totalAmount += p.price * it.quantity;
        items.push({ productId: p.id, quantity: it.quantity, price: p.price });
      }
      return tx.order.create({ data: { customerId, merchantProfileId: data.merchantProfileId, deliveryAddress: data.deliveryAddress, totalAmount, items: { create: items } } });
    });
    res.status(201).json({ message: 'Order placed. Waiting for a driver.', order });
  } catch (e) { fail(res, e, 'Server error during checkout'); }
};


export const getAvailableOrders = async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { status: 'PENDING' },
      include: {
        merchantProfile: { 
          select: { 
            storeName: true
          } 
        },
        items: { 
          include: { 
            product: { select: { name: true } } 
          } 
        }
      },
      orderBy: { createdAt: 'asc' }
    });

    res.status(200).json({ count: orders.length, orders });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching orders' });
  }
};


export const acceptOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const driverId = req.user.id;

    const order = await prisma.order.findUnique({ where: { id } });
    
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'PENDING') return res.status(400).json({ message: 'Order already accepted or completed' });

    const updatedOrder = await prisma.order.update({
      where: { id },
      data: {
        driverId,
        status: 'ACCEPTED'
      }
    });

    res.status(200).json({ message: 'Order accepted successfully', order: updatedOrder });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error accepting order' });
  }
};


export const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; 
    const driverId = req.user.id;

    if (!['PICKED_UP', 'DELIVERED'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status update' });
    }

    const order = await prisma.order.findUnique({ 
      where: { id },
      include: { merchantProfile: true }
    });

    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.driverId !== driverId) return res.status(403).json({ message: 'You are not the driver for this order' });

    const updatedOrder = await prisma.order.update({
      where: { id },
      data: { status }
    });

    if (status === 'DELIVERED') {
      const platformFee = order.totalAmount * 0.10;
      const merchantPayout = order.totalAmount - platformFee;

      await prisma.merchantProfile.upsert({
        where: { id: order.merchantProfileId },
        update: { walletBalance: { increment: merchantPayout } },
        create: { 
          userId: order.merchantProfile.userId, 
          storeName: `Store-${order.merchantProfile.userId.substring(0, 5)}`, 
          walletBalance: merchantPayout,
          isApproved: true
        }
      });

      await prisma.driverProfile.upsert({
        where: { userId: driverId },
        update: { 
          walletBalance: { increment: order.deliveryFee },
          totalDeliveries: { increment: 1 }
        },
        create: {
          userId: driverId,
          walletBalance: order.deliveryFee,
          totalDeliveries: 1
        }
      });
    }

    res.status(200).json({ message: `Order marked as ${status}`, order: updatedOrder });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error updating order status' });
  }
};

export const getMyOrders = async (req, res) => {
  try {
    const customerId = req.user.id;
    const orders = await prisma.order.findMany({
      where: { customerId },
      include: { items: { include: { product: true } }, merchantProfile: { select: { storeName: true } } },
      orderBy: { createdAt: 'desc' }
    });
    res.status(200).json({ count: orders.length, orders });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching your orders' });
  }
};