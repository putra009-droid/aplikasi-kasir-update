const express = require('express');
const router = express.Router();
const { 
  createTransaction, 
  getTransactions, 
  getTransaction, 
  updateTransactionStatus,
  payDebt,
  receiveOrder // <--- Pastikan ini di-import!
} = require('../controllers/transactionController');

// Middleware untuk proteksi (Login Wajib)
const { auth, adminAuth } = require('../middleware/auth');

// Semua route di bawah ini wajib login
router.use(auth);

// =================================================================
// DEFINISI ROUTES
// =================================================================

// 1. Ambil daftar transaksi
router.get('/', getTransactions);

// 2. Buat transaksi baru (Penjualan / Pembelian / Restock)
router.post('/', createTransaction);

// 3. Ambil detail satu transaksi
router.get('/:id', getTransaction);

// 4. Update status transaksi (Khusus Admin)
router.patch('/:id/status', adminAuth, updateTransactionStatus);

// 5. Bayar Hutang
router.post('/:id/pay', payDebt); 

// ✅ 6. ROUTE BARU: TERIMA BARANG (Ini yang tadi error)
router.post('/:id/receive', receiveOrder);

module.exports = router;