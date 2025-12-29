const express = require('express');
const router = express.Router();
const { 
  getDashboardSummary, 
  getSalesReport, 
  getStockReport,
  getStockCard,    
  getStockSummary,
  getLowStockProducts // ✅ TAMBAHAN: Import fungsi stok kritis
} = require('../controllers/reportController');
const { auth } = require('../middleware/auth');

router.use(auth); // Lindungi semua route dengan login

// 1. Dashboard
router.get('/dashboard', getDashboardSummary);

// 2. Laporan Penjualan
router.get('/sales', getSalesReport);

// 3. Laporan Aset Stok
router.get('/stock', getStockReport);

// 4. Kartu Stok (History Mutasi)
router.get('/stock-card', getStockCard);

// 5. Ringkasan Gudang
router.get('/stock-summary', getStockSummary);

// ✅ 6. ROUTE BARU: Alert Stok Kritis
router.get('/low-stock', getLowStockProducts);

module.exports = router;