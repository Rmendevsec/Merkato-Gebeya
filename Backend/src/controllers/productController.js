import { z } from 'zod';
import prisma from '../config/db.js';

const productSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  price: z.coerce.number().positive(),
  stock: z.coerce.number().int().nonnegative(),
  category: z.string().optional(),
});

export const createProduct = async (req, res) => {
  try {
    const userId = req.user.id;
    
    const merchantProfile = await prisma.merchantProfile.findUnique({
      where: { userId }
    });

    if (!merchantProfile) {
      return res.status(404).json({ message: 'Merchant profile not found.' });
    }

    if (!merchantProfile.isApproved) {
      return res.status(403).json({ message: 'Your merchant account is not approved yet. Please complete KYC.' });
    }

    const validatedData = productSchema.parse(req.body);

const imageUrl = req.files && req.files.length > 0 ? `/uploads/${req.files[0].filename}` : null;

    const product = await prisma.product.create({
      data: {
        merchantProfileId: merchantProfile.id,
        name: validatedData.name,
        description: validatedData.description,
        price: validatedData.price,
        stock: validatedData.stock,
        category: validatedData.category,
        imageUrl,
      }
    });

    res.status(201).json({ message: 'Product created successfully', product });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error during product creation' });
  }
};


export const getAllProducts = async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      include: {
        merchantProfile: {
          select: { storeName: true, rating: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.status(200).json({ count: products.length, products });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching products' });
  }
};

export const getMyProducts = async (req, res) => {
  try {
    const userId = req.user.id;
    const merchantProfile = await prisma.merchantProfile.findUnique({ where: { userId } });

    if (!merchantProfile) return res.status(404).json({ message: 'Merchant profile not found.' });

    const products = await prisma.product.findMany({
      where: { merchantProfileId: merchantProfile.id },
      orderBy: { createdAt: 'desc' }
    });

    res.status(200).json({ count: products.length, products });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching your products' });
  }
};


export const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const merchantProfile = await prisma.merchantProfile.findUnique({ where: { userId } });
    if (!merchantProfile) return res.status(404).json({ message: 'Merchant profile not found.' });

    const product = await prisma.product.findUnique({ where: { id } });
    
    if (!product || product.merchantProfileId !== merchantProfile.id) {
      return res.status(404).json({ message: 'Product not found or unauthorized' });
    }

    await prisma.product.delete({ where: { id } });

    res.status(200).json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error deleting product' });
  }
};


export const searchProducts = async (req, res) => {
  try {
    const {
      q, category, minPrice, maxPrice, brand, condition,
      hasDiscount, inStock, sortBy = "newest", page = 1, limit = 24,
    } = req.query;

    const where = { isActive: true };

    if (q && q.trim()) {
      const term = q.trim();
      where.OR = [
        { name: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
        { category: { contains: term, mode: "insensitive" } },
        { brand: { contains: term, mode: "insensitive" } },
      ];
    }
    if (category) where.category = category;

    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price.gte = parseFloat(minPrice);
      if (maxPrice) where.price.lte = parseFloat(maxPrice);
    }

    if (brand) {
      const brands = brand.split(",").filter(Boolean);
      if (brands.length) where.brand = { in: brands };
    }
    if (condition) {
      const conds = condition.split(",").filter(Boolean);
      if (conds.length) where.condition = { in: conds };
    }
    if (hasDiscount === "true") where.oldPrice = { not: null };
    if (inStock === "true") where.stock = { gt: 0 };

    const orderMap = {
      price_asc: { price: "asc" },
      price_desc: { price: "desc" },
      newest: { createdAt: "desc" },
      oldest: { createdAt: "asc" },
      popular: { views: "desc" },
      name_asc: { name: "asc" },
    };
    const orderBy = orderMap[sortBy] || { createdAt: "desc" };

    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, parseInt(limit) || 24);
    const skip = (pageNum - 1) * limitNum;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: { merchantProfile: { select: { storeName: true, rating: true } } },
        orderBy,
        skip,
        take: limitNum,
      }),
      prisma.product.count({ where }),
    ]);

    res.json({
      products,
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum)),
      limit: limitNum,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error searching products" });
  }
};

export const getFilterOptions = async (req, res) => {
  try {
    const { category } = req.query;
    const where = { isActive: true };
    if (category) where.category = category;

    const products = await prisma.product.findMany({
      where,
      select: { price: true, brand: true, condition: true, category: true, oldPrice: true },
    });

    const brandCounts = {};
    const conditionCounts = {};
    const categoryCounts = {};

    products.forEach((p) => {
      const b = p.brand || "Other";
      brandCounts[b] = (brandCounts[b] || 0) + 1;

      const c = p.condition || "NEW";
      conditionCounts[c] = (conditionCounts[c] || 0) + 1;

      if (p.category) categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
    });

    const prices = products.map((p) => p.price).filter((n) => typeof n === "number");
    const priceMin = prices.length ? Math.min(...prices) : 0;
    const priceMax = prices.length ? Math.max(...prices) : 0;

    const rangeDefs = [
      { label: "Under 1,000", min: 0, max: 1000 },
      { label: "1,000 – 5,000", min: 1000, max: 5000 },
      { label: "5,000 – 10,000", min: 5000, max: 10000 },
      { label: "10,000 – 25,000", min: 10000, max: 25000 },
      { label: "25,000+", min: 25000, max: null },
    ];
    const priceRanges = rangeDefs
      .map((r) => ({
        ...r,
        count: products.filter((p) => p.price >= r.min && (r.max === null || p.price <= r.max)).length,
      }))
      .filter((r) => r.count > 0);

    res.json({
      totalCount: products.length,
      priceRange: { min: priceMin, max: priceMax },
      priceRanges,
      brands: Object.entries(brandCounts)
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count),
      conditions: Object.entries(conditionCounts)
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count),
      categories: Object.entries(categoryCounts)
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error fetching filters" });
  }
};

export const incrementProductView = async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.product.update({
      where: { id },
      data: { views: { increment: 1 } },
    });
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
};