import { z } from 'zod';
import prisma from '../config/db.js';

const schema = z.object({
  amount: z.number().positive().min(100),
  method: z.enum(['TELEBIRR', 'CBE', 'BANK']),
  accountNumber: z.string().min(5),
  accountName: z.string().min(2).optional(),
});

export const requestPayout = async (req, res) => {
  try {
    const data = schema.parse(req.body);
    const userId = req.user.id;
    const role = req.user.role;

    // Check wallet balance
    let balance = 0;
    if (role === 'DRIVER') {
      const dp = await prisma.driverProfile.findUnique({ where: { userId } });
      balance = dp?.walletBalance || 0;
    } else if (role === 'MERCHANT') {
      const mp = await prisma.merchantProfile.findUnique({ where: { userId } });
      balance = mp?.walletBalance || 0;
    } else {
      return res.status(403).json({ message: 'Only drivers and merchants can request payouts' });
    }

    if (data.amount > balance) {
      return res.status(400).json({ message: `Insufficient balance. Available: ${balance.toFixed(2)} ETB` });
    }

    const payout = await prisma.payoutRequest.create({
      data: { ...data, userId },
    });
    res.status(201).json({ message: 'Payout requested', payout });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ message: 'Validation error', details: e.errors });
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const listPayouts = async (req, res) => {
  try {
    const payouts = await prisma.payoutRequest.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ count: payouts.length, payouts });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};