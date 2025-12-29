const express = require('express');
const router = express.Router();

// Import semua Controller yang dibutuhkan
const { 
    setupInitialCOA, 
    getJournals, 
    createExpense, 
    getExpenseAccounts 
} = require('../controllers/accountingController');

// Middleware Auth
const { auth, adminAuth } = require('../middleware/auth');

// Wajib Login untuk akses fitur ini
router.use(auth);

// =================================================================
// DEFINISI ROUTES AKUNTANSI
// =================================================================

// 1. Setup Awal Akun COA (Sekali Pakai)
router.post('/setup', adminAuth, setupInitialCOA);

// 2. Lihat Data Jurnal
router.get('/journals', adminAuth, getJournals);

// 3. Ambil Daftar Akun Beban (Untuk Dropdown di Frontend)
router.get('/expense-accounts', adminAuth, getExpenseAccounts);

// 4. Catat Pengeluaran Baru (Bayar Listrik, Gaji, dll)
router.post('/expense', adminAuth, createExpense);

module.exports = router;