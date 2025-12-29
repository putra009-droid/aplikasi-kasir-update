const express = require('express');
const router = express.Router();
const { 
  getWarehouses, 
  createWarehouse, 
  getWarehouseStock, 
  transferStock,
  migrateInitialData // <--- Import fungsi barunya
} = require('../controllers/warehouseController');
const { auth, adminAuth } = require('../middleware/auth');

router.use(auth);

// 1. Ambil daftar gudang
router.get('/', getWarehouses);

// 2. Buka gudang baru
router.post('/', adminAuth, createWarehouse);

// 3. Cek stok spesifik
router.get('/:id/stock', getWarehouseStock);

// 4. Transfer stok
router.post('/transfer', transferStock);

// 🔥 5. ROUTE POSTMAN KHUSUS MIGRASI (Sekali Pakai) 🔥
router.post('/migrate', adminAuth, migrateInitialData);

module.exports = router;