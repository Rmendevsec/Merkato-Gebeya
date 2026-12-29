import { z } from 'zod';
import prisma from '../config/db.js';

const schema = z.object({
  label: z.string().min(1).max(30).optional(),
  fullAddress: z.string().min(5).max(200),
  landmark: z.string().max(100).optional(),
  phone: z.string().min(10).optional(),
  isDefault: z.boolean().optional(),
});

export const listAddresses = async (req, res) => {
  try {
    const addresses = await prisma.address.findMany({
      where: { userId: req.user.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    res.json({ count: addresses.length, addresses });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const createAddress = async (req, res) => {
  try {
    const data = schema.parse(req.body);
    if (data.isDefault) {
      await prisma.address.updateMany({
        where: { userId: req.user.id },
        data: { isDefault: false },
      });
    }
    const address = await prisma.address.create({
      data: { ...data, userId: req.user.id },
    });
    res.status(201).json({ message: 'Address added', address });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ message: 'Validation error', details: e.errors });
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const updateAddress = async (req, res) => {
  try {
    const { id } = req.params;
    const data = schema.partial().parse(req.body);
    const existing = await prisma.address.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!existing) return res.status(404).json({ message: 'Address not found' });

    if (data.isDefault) {
      await prisma.address.updateMany({
        where: { userId: req.user.id, id: { not: id } },
        data: { isDefault: false },
      });
    }
    const address = await prisma.address.update({ where: { id }, data });
    res.json({ message: 'Address updated', address });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ message: 'Validation error', details: e.errors });
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};

export const deleteAddress = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.address.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!existing) return res.status(404).json({ message: 'Address not found' });
    await prisma.address.delete({ where: { id } });
    res.json({ message: 'Address deleted' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
};