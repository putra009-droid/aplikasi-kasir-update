const express = require('express');
const { 
  getCustomers, 
  getCustomer,      // ✅ DITAMBAHKAN
  createCustomer, 
  updateCustomer,   // ✅ DITAMBAHKAN
  deleteCustomer 
} = require('../controllers/customerController');
const { auth } = require('../middleware/auth');

const router = express.Router();

// GET /api/customers - Get all customers with pagination & search
router.get('/', auth, getCustomers);

// GET /api/customers/:id - Get single customer with transaction history
router.get('/:id', auth, getCustomer);        // ✅ DITAMBAHKAN

// POST /api/customers - Create new customer
router.post('/', auth, createCustomer);

// PUT /api/customers/:id - Update customer
router.put('/:id', auth, updateCustomer);     // ✅ DITAMBAHKAN

// DELETE /api/customers/:id - Delete customer
router.delete('/:id', auth, deleteCustomer);

module.exports = router;