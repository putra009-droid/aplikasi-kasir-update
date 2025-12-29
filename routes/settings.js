const express = require('express');
const multer = require('multer');
const path = require('path');
const { getSettings, updateSettings } = require('../controllers/settingController');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// =================================================================
// 1. SETUP MULTER (UNTUK UPLOAD LOGO STRUK)
// =================================================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Pastikan folder 'uploads/settings' sudah ada
    cb(null, 'uploads/settings/');
  },
  filename: (req, file, cb) => {
    // Format: logo-TIMESTAMP.jpg
    cb(null, 'logo-' + Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// =================================================================
// 2. SECURITY GATE (GEMBOK BESI) 🔒
// =================================================================
router.use(auth);       // Wajib Login
router.use(adminAuth);  // Wajib ADMIN (Kasir dilarang masuk)

// =================================================================
// 3. ROUTES
// =================================================================
router.get('/', getSettings);

// Middleware upload disisipkan di sini
router.put('/', upload.single('logo'), updateSettings);

module.exports = router;