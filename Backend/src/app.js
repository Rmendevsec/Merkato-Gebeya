import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import authRoutes from './routes/authRoutes.js';
import vehicleRoutes from './routes/vehicleRoutes.js';
import kycRoutes from './routes/kycRoutes.js'; 
import productRoutes from './routes/productRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import videoRoutes from './routes/videoRoutes.js';
import passwordResetRoutes from './routes/passwordResetRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import payoutRoutes from './routes/payoutRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import multer from 'multer';
const app = express();

app.use(helmet({ crossOriginResourcePolicy: false })); 
app.use(cors());
app.use(express.json());

app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));


app.use('/api/videos', videoRoutes);
app.use('/api/password-reset', passwordResetRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/kyc', kycRoutes); 
app.use('/api/admin', adminRoutes); 
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.get('/', (req, res) => {
  res.status(200).json({ status: 'success', message: 'Merkato Backend API is running smoothly 🚀' });
});
import multer from 'multer';

// Multer-specific error handler
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        message: 'File too large. Max size is 500 MB.',
        code: 'FILE_TOO_LARGE',
      });
    }
    return res.status(400).json({
      message: `Upload error: ${err.message}`,
      code: err.code,
    });
  }
  next(err);
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong on the server' });
});
app.use('/api/profile', profileRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/reviews', reviewRoutes);

app.use('/api/payouts', payoutRoutes);
app.use('/api/notifications', notificationRoutes);
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    console.error("Multer Error:", err);
    return res.status(400).json({ message: `Upload error: ${err.message}` });
  } 
  console.error(err.stack);
  res.status(500).json({ message: err.message || 'Something went wrong on the server' });
});

export default app;