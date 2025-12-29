const express = require('express');
const { getAdjustments, createAdjustment } = require('../controllers/stockAdjustmentController');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.use(auth); // Harus login

router.get('/', getAdjustments);      // Ambil riwayat
router.post('/', createAdjustment);   // Input opname baru

module.exports = router;