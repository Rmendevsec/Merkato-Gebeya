import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  createProduct, getAllProducts, getMyProducts, deleteProduct,
  searchProducts, getFilterOptions, incrementProductView,
  getProductById, updateProductImages,
} from '../controllers/productController.js';

const router = express.Router();

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `prod-${req.user.id.slice(0, 8)}-${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

const imageFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) cb(null, true);
  else cb(new Error('Only image files are allowed'), false);
};

const upload = multer({
  storage,
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

/* ---------- Public ---------- */
router.get('/', getAllProducts);
router.get('/search', searchProducts);
router.get('/filters', getFilterOptions);
router.post('/:id/view', incrementProductView);
router.get('/:id', getProductById);          // ← NEW — must be after /search, /filters

/* ---------- Merchant ---------- */
router.use(protect, authorize('MERCHANT'));

router.post(
  '/',
  upload.fields([
    { name: 'image', maxCount: 1 },      // legacy single-image
    { name: 'images', maxCount: 5 },     // new multi-image
  ]),
  createProduct
);
router.patch(
  '/:id/images',
  upload.array('images', 5),
  updateProductImages
);
router.get('/my-products', getMyProducts);
router.delete('/:id', deleteProduct);

export default router;