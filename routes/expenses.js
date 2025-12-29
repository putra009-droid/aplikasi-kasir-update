const express = require('express');
const { getExpenses, createExpense, deleteExpense } = require('../controllers/expenseController');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

router.use(auth); // Semua harus login

router.get('/', getExpenses);
router.post('/', createExpense); // Staff boleh input pengeluaran (misal beli bensin)
router.delete('/:id', adminAuth, deleteExpense); // Hapus hanya boleh admin

module.exports = router;