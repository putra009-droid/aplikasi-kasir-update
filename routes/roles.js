const express = require('express');
const router = express.Router();
const { getRoles, createRole, updateRolePermissions } = require('../controllers/roleController');
const { auth } = require('../middleware/auth');

router.use(auth);
router.get('/', getRoles);
router.post('/', createRole);
router.put('/:id', updateRolePermissions);

module.exports = router;