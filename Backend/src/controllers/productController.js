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
      where: { userId },
    });

    if (!merchantProfile) {
      return res.status(404).json({ message: 'Merchant profile not found.' });
    }
    if (!merchantProfile.isApproved) {
      return res.status(403).json({
        message: 'Your merchant account is not approved yet. Please complete KYC.',
      });
    }

    const validatedData = productSchema.parse(req.body);

    /* -------- Collect all uploaded images -------- */
    // upload.fields populates req.files as { image: [...], images: [...] }
    const allFiles = [
      ...((req.files && req.files.image) || []),
      ...((req.files && req.files.images) || []),
    ];

    const imagePaths = allFiles.map((f) => `/uploads/${f.filename}`);
    const primaryImage = imagePaths[0] || null;

    const product = await prisma.product.create({
      data: {
        merchantProfileId: merchantProfile.id,
        name: validatedData.name,
        description: validatedData.description,
        price: validatedData.price,
        stock: validatedData.stock,
        category: validatedData.category,
        imageUrl: primaryImage,          // legacy single-image field
        images: imagePaths,              // new array
      },
    });

    res.status(201).json({ message: 'Product created successfully', product });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', details: error.errors });
    }
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Image too large (max 5 MB each)' });
    }
    console.error(error);
    res.status(500).json({ message: 'Server error during product creation' });
  }
};

/* ---------- NEW: get single product + related ---------- */

export const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        merchantProfile: {
          select: {
            id: true,
            storeName: true,
            rating: true,
          },
        },
        videos: {
          where: { isActive: true },
          take: 6,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!product || !product.isActive) {
      return res.status(404).json({ message: 'Product not found' });
    }

    /* Related — same category, brand, or merchant */
    const orClauses = [];
    if (product.category) orClauses.push({ category: product.category });
    if (product.brand) orClauses.push({ brand: product.brand });
    orClauses.push({ merchantProfileId: product.merchantProfileId });

    const related = await prisma.product.findMany({
      where: {
        id: { not: id },
        isActive: true,
        OR: orClauses,
      },
      include: {
        merchantProfile: { select: { storeName: true, rating: true } },
      },
      orderBy: { views: 'desc' },
      take: 8,
    });

    res.json({ product, related });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error fetching product' });
  }
};

/* ---------- NEW: replace images for existing product ---------- */

export const updateProductImages = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const merchantProfile = await prisma.merchantProfile.findUnique({
      where: { userId },
    });
    if (!merchantProfile) {
      return res.status(404).json({ message: 'Merchant profile not found.' });
    }

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product || product.merchantProfileId !== merchantProfile.id) {
      return res.status(404).json({ message: 'Product not found or unauthorized' });
    }

    const newFiles = req.files || [];
    const newPaths = newFiles.map((f) => `/uploads/${f.filename}`);
    if (!newPaths.length) {
      return res.status(400).json({ message: 'No images uploaded' });
    }

    // Combine with existing (keep up to 5 total)
    const combined = [...(product.images || []), ...newPaths].slice(0, 5);

    const updated = await prisma.product.update({
      where: { id },
      data: {
        images: combined,
        imageUrl: combined[0] || null,
      },
    });

    res.json({ message: 'Images updated', product: updated });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error updating images' });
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

export const getMerchantStore = async (req, res) => {
  try {
    const { id } = req.params;

    const merchantRaw = await prisma.merchantProfile.findUnique({
      where: { id },
      select: {
        id: true,
        storeName: true,
        rating: true,
        _count: { select: { products: true, liveStreams: true } },
        user: { select: { phone: true, createdAt: true } },
      },
    });

    if (!merchantRaw) {
      return res.status(404).json({ message: "Merchant not found" });
    }

    // Flatten user.createdAt to merchant.createdAt so the frontend can keep using it
    const merchant = {
      ...merchantRaw,
      createdAt: merchantRaw.user?.createdAt || new Date().toISOString(),
      user: undefined,
    };

    const products = await prisma.product.findMany({
      where: { merchantProfileId: id, isActive: true },
      orderBy: { createdAt: "desc" },
      include: {
        merchantProfile: { select: { storeName: true, rating: true } },
      },
    });

    // Reviews aggregate
    let avgReviewRating = null;
    let totalReviews = 0;
    try {
      const reviews = await prisma.review.aggregate({
        where: { merchantProfileId: id },
        _avg: { rating: true },
        _count: true,
      });
      avgReviewRating = reviews._avg.rating;
      totalReviews = reviews._count;
    } catch {
      // Review model not yet pushed — ignore
    }

    res.json({
      merchant: {
        ...merchant,
        avgReviewRating,
        totalReviews,
      },
      products,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error fetching store" });
  }
};