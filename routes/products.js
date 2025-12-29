const express = require('express');
const multer = require('multer');
const path = require('path');
const { 
  getProducts, 
  getProduct, 
  createProduct, 
  updateProduct, 
  deleteProduct, 
  updateStock, 
  importProducts 
} = require('../controllers/productController');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// --- SETUP MULTER ---
// Pastikan folder 'public/uploads/products' ada atau dibuat otomatis
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../public/uploads/products/')), 
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'product-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/jpeg|jpg|png|webp/.test(path.extname(file.originalname).toLowerCase())) return cb(null, true);
    cb(new Error('Only images allowed!'));
  }
});

router.use(auth);

// 🔥 ROUTE IMPORT (WAJIB DITARUH PALING ATAS SEBELUM /:id) 🔥
router.post('/import', adminAuth, importProducts);

// Public/User Routes
router.get('/', getProducts);

// ⚠️ Route dengan parameter ID (/:id) harus di bawah route statis (seperti /import)
router.get('/:id', getProduct);

// Admin Routes (CRUD)
// ✅ PERBAIKAN: Gunakan 'thumbnail' agar sesuai dengan Frontend React
router.post('/', adminAuth, upload.single('thumbnail'), createProduct);
router.put('/:id', adminAuth, upload.single('thumbnail'), updateProduct);
router.delete('/:id', adminAuth, deleteProduct);

// ✅ PERBAIKAN 404: Ubah PATCH jadi PUT sesuai request Frontend
router.put('/:id/stock', adminAuth, updateStock); 

module.exports = router;