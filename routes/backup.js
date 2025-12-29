const express = require('express');
const router = express.Router();
const multer = require('multer');
const { backupDatabase, restoreDatabase } = require('../controllers/backupController');
const { auth, adminAuth } = require('../middleware/auth'); // Hanya Admin yang boleh!

// Setup Multer untuk upload file SQL sementara
const upload = multer({ dest: 'uploads/temp/' });

// Route Backup (Download SQL)
router.get('/download', auth, adminAuth, backupDatabase);

// Route Restore (Upload SQL)
router.post('/restore', auth, adminAuth, upload.single('sqlFile'), restoreDatabase);

module.exports = router;