const { Expense, User } = require('../models');
const { Op } = require('sequelize');

// GET ALL EXPENSES (Filter Tanggal & Pagination)
const getExpenses = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, startDate, endDate, search } = req.query;
    const offset = (page - 1) * limit;
    
    let where = {};

    // Filter Tanggal
    if (startDate && endDate) {
      where.date = { [Op.between]: [startDate, endDate] };
    }

    // Filter Pencarian Nama Pengeluaran
    if (search) {
      where.name = { [Op.like]: `%${search}%` };
    }

    const { count, rows } = await Expense.findAndCountAll({
      where,
      include: [{ model: User, as: 'user', attributes: ['name'] }],
      order: [['date', 'DESC'], ['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    const totalExpenseAmount = await Expense.sum('amount', { where });

    res.json({
      success: true,
      data: rows,
      summary: {
        totalAmount: totalExpenseAmount || 0
      },
      pagination: {
        total: count,
        page: parseInt(page),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) { next(error); }
};

// CREATE EXPENSE
const createExpense = async (req, res, next) => {
  try {
    const { name, amount, category, date, notes } = req.body;
    const expense = await Expense.create({
      name, 
      amount, 
      category: category || 'Operasional',
      date: date || new Date(),
      notes,
      userId: req.user.id
    });
    res.status(201).json({ success: true, message: 'Pengeluaran dicatat', data: expense });
  } catch (error) { next(error); }
};

// DELETE EXPENSE
const deleteExpense = async (req, res, next) => {
  try {
    const expense = await Expense.findByPk(req.params.id);
    if (!expense) return res.status(404).json({ message: 'Data tidak ditemukan' });
    
    await expense.destroy();
    res.json({ success: true, message: 'Pengeluaran dihapus' });
  } catch (error) { next(error); }
};

module.exports = { getExpenses, createExpense, deleteExpense };