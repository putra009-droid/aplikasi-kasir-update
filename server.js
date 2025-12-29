const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

// Import Database Models
const db = require('./models');

// --- IMPORT ROUTES ---
const warehouseRoutes = require('./routes/warehouses');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const categoryRoutes = require('./routes/categories');
const productRoutes = require('./routes/products'); 
const customerRoutes = require('./routes/customers');
const transactionRoutes = require('./routes/transactions');
const reportRoutes = require('./routes/reports'); 
const settingRoutes = require('./routes/settings');
const expenseRoutes = require('./routes/expenses');
const stockAdjustmentRoutes = require('./routes/stockAdjustments');
const aiRoutes = require('./routes/aiRoutes'); 
const accountingRoutes = require('./routes/accounting');

// ✅ IMPORT ROUTE BACKUP
const backupRoutes = require('./routes/backup'); 

const app = express();
const PORT = process.env.PORT || 5000;

// --- MIDDLEWARE ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- STATIC FOLDER SETUP ---
const productUploadDir = path.join(__dirname, 'uploads/products');
if (!fs.existsSync(productUploadDir)) fs.mkdirSync(productUploadDir, { recursive: true });

const settingUploadDir = path.join(__dirname, 'uploads/settings');
if (!fs.existsSync(settingUploadDir)) fs.mkdirSync(settingUploadDir, { recursive: true });

const tempUploadDir = path.join(__dirname, 'uploads/temp'); 
if (!fs.existsSync(tempUploadDir)) fs.mkdirSync(tempUploadDir, { recursive: true });

const backupDir = path.join(__dirname, 'backups');
if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

// Sajikan folder uploads agar gambar bisa diakses
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// --- REGISTER API ROUTES ---
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/stock-adjustments', stockAdjustmentRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/roles', require('./routes/roles'));
app.use('/api/warehouses', warehouseRoutes);
app.use('/api/accounting', accountingRoutes);
app.use('/api/backup', backupRoutes);

// 🔥🔥🔥 INTEGRASI FRONTEND (REACT) KE BACKEND 🔥🔥🔥
// 1. Sajikan file statis dari folder 'public' (Hasil Build React)
app.use(express.static(path.join(__dirname, 'public')));

// 2. Route apapun yang tidak dikenal API, kembalikan ke React (index.html)
// Ini penting agar Refresh halaman tidak 404
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
// 🔥🔥🔥 AKHIR INTEGRASI 🔥🔥🔥

// Error Handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Internal Server Error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// --- START SERVER ---
const startServer = async () => {
  try {
    // Sync Database
    await db.sequelize.sync(); 
    console.log('✅ Database connected & synchronized.');

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`💻 Akses Aplikasi: http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
  }
};

startServer();