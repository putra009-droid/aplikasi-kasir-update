const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ dest: 'uploads/temp/' }); // Folder sementara
const { scanProductImage } = require('../controllers/aiController');

// Endpoint: POST /api/ai/scan
router.post('/scan', upload.single('image'), scanProductImage);

module.exports = router;