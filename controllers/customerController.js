const { Customer, Transaction } = require('../models');
const { Op } = require('sequelize');
const { sequelize } = require('../config/database'); // ✅ TAMBAHKAN INI

// ✅ GET SINGLE CUSTOMER
const getCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const customer = await Customer.findByPk(id, {
      include: [{
        model: Transaction,
        as: 'transactions',
        attributes: ['id', 'transactionNumber', 'type', 'totalAmount', 'transactionDate', 'status'],
        limit: 10,
        order: [['createdAt', 'DESC']]
      }]
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    // Get transaction statistics - ✅ DIPERBAIKI
    const totalTransactions = await Transaction.count({ 
      where: { customerId: id } 
    });
    
    const totalSpentResult = await Transaction.findOne({
      where: { customerId: id },
      attributes: [
        [sequelize.fn('SUM', sequelize.col('totalAmount')), 'totalSpent']
      ],
      raw: true
    });

    const totalSpent = parseFloat(totalSpentResult?.totalSpent || 0);

    res.json({
      success: true,
      data: {
        ...customer.toJSON(),
        stats: {
          totalTransactions,
          totalSpent
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// ✅ UPDATE CUSTOMER
const updateCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, email, phone, address, type } = req.body;

    // Find customer
    const customer = await Customer.findByPk(id);
    
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    // Check if email already exists (if changing email)
    if (email && email !== customer.email) {
      const existingCustomer = await Customer.findOne({ 
        where: { 
          email,
          id: { [Op.ne]: id } // Exclude current customer
        } 
      });
      
      if (existingCustomer) {
        return res.status(400).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    // Update customer
    await customer.update({
      name: name || customer.name,
      email: email || customer.email,
      phone: phone || customer.phone,
      address: address || customer.address,
      type: type || customer.type
    });

    // Reload with transactions
    await customer.reload({
      include: [{
        model: Transaction,
        as: 'transactions',
        attributes: ['id', 'transactionNumber', 'totalAmount', 'transactionDate'],
        limit: 5
      }]
    });

    res.json({
      success: true,
      message: 'Customer updated successfully',
      data: customer
    });
  } catch (error) {
    next(error);
  }
};

// ✅ GET CUSTOMERS WITH PAGINATION & SEARCH
const getCustomers = async (req, res, next) => {
  try {
    const { search, type, page = 1, limit = 20, sortBy = 'name', sortOrder = 'ASC' } = req.query;
    
    let where = {};
    
    // Search filter
    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
        { phone: { [Op.like]: `%${search}%` } }
      ];
    }
    
    // Type filter
    if (type && ['retail', 'wholesale'].includes(type)) {
      where.type = type;
    }
    
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    const { count, rows: customers } = await Customer.findAndCountAll({
      where,
      include: [{
        model: Transaction,
        as: 'transactions',
        attributes: ['id', 'transactionNumber', 'totalAmount'],
        required: false
      }],
      order: [[sortBy, sortOrder.toUpperCase()]],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    // Calculate customer statistics
    const customerStats = {
      total: count,
      retail: await Customer.count({ where: { type: 'retail' } }),
      wholesale: await Customer.count({ where: { type: 'wholesale' } }),
      withTransactions: await Customer.count({
        include: [{
          model: Transaction,
          as: 'transactions',
          required: true
        }]
      })
    };

    res.json({
      success: true,
      data: customers,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit)
      },
      stats: customerStats
    });
  } catch (error) {
    next(error);
  }
};

// ✅ CREATE CUSTOMER
const createCustomer = async (req, res, next) => {
  try {
    const { name, email, phone, address, type } = req.body;

    // Check if email already exists
    if (email) {
      const existingCustomer = await Customer.findOne({ where: { email } });
      if (existingCustomer) {
        return res.status(400).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    const customer = await Customer.create({
      name,
      email,
      phone,
      address,
      type: type || 'retail'
    });

    res.status(201).json({
      success: true,
      message: 'Customer created successfully',
      data: customer
    });
  } catch (error) {
    next(error);
  }
};

// ✅ DELETE CUSTOMER
const deleteCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Cari customer
    const customer = await Customer.findByPk(id);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    // Cek apakah customer punya transaksi
    const transactionCount = await Transaction.count({
      where: { customerId: id }
    });

    if (transactionCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete customer with existing transactions'
      });
    }

    // Hapus customer
    await customer.destroy();

    res.json({
      success: true,
      message: 'Customer deleted successfully'
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer
};