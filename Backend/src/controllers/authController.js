import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import prisma from '../config/db.js';

const registerSchema = z.object({
  email: z.string().email().optional(),
  phone: z.string().min(10),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(2).max(100).optional(),
  storeName: z.string().min(2).max(100).optional(),
});

const loginSchema = z.object({
  phone: z.string(),
  password: z.string(),
});

export const generateTokens = (userId) => {
  const accessToken = jwt.sign({ id: userId }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
  return { accessToken, refreshToken };
};

const createUser = async (req, res, assignedRole) => {
  try {
    const validatedData = registerSchema.parse(req.body);

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: validatedData.phone },
          validatedData.email ? { email: validatedData.email } : {}
        ]
      }
    });

    if (existingUser) {
      return res.status(400).json({ message: 'User with this phone or email already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(validatedData.password, salt);
const user = await prisma.user.create({
  data: {
    phone: validatedData.phone,
    email: validatedData.email,
    passwordHash,
    role: assignedRole,
    name: validatedData.name || null,
  }
});

if (assignedRole === 'MERCHANT') {
  await prisma.merchantProfile.create({
    data: {
      userId: user.id,
      storeName: validatedData.storeName || validatedData.name || `Merchant ${validatedData.phone.slice(-4)}`,
      isApproved: false
    }
  });
}

if (assignedRole === 'MERCHANT') {
  await prisma.merchantProfile.create({
    data: {
      userId: user.id,
      storeName: `Store-${validatedData.phone}`,
      isApproved: false
    }
  });
}

    if (assignedRole === 'MERCHANT') {
      await prisma.merchantProfile.create({
        data: {
          userId: user.id,
          storeName: `Store-${validatedData.phone}`,
          isApproved: false
        }
      });
    } else if (assignedRole === 'DRIVER') {
      await prisma.driverProfile.create({
        data: {
          userId: user.id,
          isOnline: false
        }
      });
    }

    const { accessToken, refreshToken } = generateTokens(user.id);

    res.status(201).json({
      message: `${assignedRole} registered successfully`,
      user: { id: user.id, phone: user.phone, email: user.email, role: user.role },
      accessToken,
      refreshToken
    });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

export const registerCustomer = (req, res) => createUser(req, res, 'CUSTOMER');
export const registerDriver = (req, res) => createUser(req, res, 'DRIVER');
export const registerMerchant = (req, res) => createUser(req, res, 'MERCHANT');

export const loginUser = async (req, res) => {
  try {
    const validatedData = loginSchema.parse(req.body);
    const cleanPhone = validatedData.phone.replace(/[\s-]/g, "");
    
    // Search by phone OR email
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: validatedData.phone },
          { phone: cleanPhone },
          { email: validatedData.phone }
        ]
      }
    });
    
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(validatedData.password, user.passwordHash);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

    const { accessToken, refreshToken } = generateTokens(user.id);
    res.status(200).json({
      message: 'Login successful',
      user: { id: user.id, phone: user.phone, email: user.email, role: user.role },
      accessToken,
      refreshToken
    });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ message: 'Validation error', details: error.errors });
    res.status(500).json({ message: 'Server error during login' });
  }
};

export const getMe = async (req, res) => {
  res.status(200).json({ user: req.user });
};
export const refreshToken = async (req, res) => {
  try {
    const { refreshToken: token } = req.body || {};
    if (!token) {
      return res.status(400).json({ message: 'Refresh token required' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          message: 'Refresh token expired. Please log in again.',
          code: 'REFRESH_EXPIRED',
        });
      }
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    const user = await prisma.user.findUnique({ where: { id: decoded.id } });
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }

    // Issue a fresh pair (this is refresh token rotation)
    const tokens = generateTokens(user.id);

    res.status(200).json({
      ...tokens,
      user: {
        id: user.id,
        phone: user.phone,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error refreshing token' });
  }
};