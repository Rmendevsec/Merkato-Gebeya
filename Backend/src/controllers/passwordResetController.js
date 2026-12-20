import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../config/db.js';

const requestSchema = z.object({
  contact: z.string().min(5),  // phone or email
});

const verifySchema = z.object({
  contact: z.string().min(5),
  code: z.string().length(6),
});

const resetSchema = z.object({
  contact: z.string().min(5),
  code: z.string().length(6),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

const hashCode = (code) => crypto.createHash('sha256').update(code).digest('hex');

const generateCode = () => Math.floor(100000 + Math.random() * 900000).toString();

/* ---------- STEP 1: Request reset ---------- */

export const requestReset = async (req, res) => {
  try {
    const { contact } = requestSchema.parse(req.body);

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ phone: contact }, { email: contact }],
      },
    });

    // Security: don't reveal whether user exists — always return success
    if (!user) {
      return res.status(200).json({
        message: 'If an account exists, a reset code has been sent.',
      });
    }

    // Invalidate any unused tokens for this user
    await prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = generateCode();
    const tokenHash = hashCode(code);

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),  // 15 minutes
      },
    });

    // 🔧 TODO: integrate real SMS/email provider
    // For now, log to console so you can test
    console.log(`\n🔐 PASSWORD RESET CODE for ${contact}: ${code}\n`);

    res.status(200).json({
      message: 'If an account exists, a reset code has been sent.',
      // Remove this devCode in production!
      ...(process.env.NODE_ENV !== 'production' && { devCode: code }),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error requesting reset' });
  }
};

/* ---------- STEP 2: Verify code (optional preview) ---------- */

export const verifyResetCode = async (req, res) => {
  try {
    const { contact, code } = verifySchema.parse(req.body);

    const user = await prisma.user.findFirst({
      where: { OR: [{ phone: contact }, { email: contact }] },
    });
    if (!user) return res.status(400).json({ message: 'Invalid or expired code' });

    const token = await prisma.passwordResetToken.findFirst({
      where: {
        userId: user.id,
        tokenHash: hashCode(code),
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!token) return res.status(400).json({ message: 'Invalid or expired code' });

    res.status(200).json({ message: 'Code is valid' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error verifying code' });
  }
};

/* ---------- STEP 3: Complete reset ---------- */

export const resetPassword = async (req, res) => {
  try {
    const { contact, code, newPassword } = resetSchema.parse(req.body);

    const user = await prisma.user.findFirst({
      where: { OR: [{ phone: contact }, { email: contact }] },
    });
    if (!user) return res.status(400).json({ message: 'Invalid or expired code' });

    const token = await prisma.passwordResetToken.findFirst({
      where: {
        userId: user.id,
        tokenHash: hashCode(code),
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!token) return res.status(400).json({ message: 'Invalid or expired code' });

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    // Update password + mark token used + invalidate all other tokens
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: token.id },
        data: { usedAt: new Date() },
      }),
      prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
    ]);

    res.status(200).json({
      message: 'Password reset successfully. You can now log in.',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error resetting password' });
  }
};