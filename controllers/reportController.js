const { Transaction, TransactionItem, Product, User, Expense, StockMutation, Customer, Warehouse, sequelize } = require('../models'); // ✅ Warehouse sudah ditambahkan
const { Op } = require('sequelize');

// =================================================================
// 1. DASHBOARD SUMMARY
// =================================================================
const getDashboardSummary = async (req, res, next) => {
  try {
    const totalSalesResult = await Transaction.sum('totalAmount', { where: { type: 'sale' } });
    const totalSales = totalSalesResult || 0;

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const todayTransactions = await Transaction.count({
      where: { type: 'sale', createdAt: { [Op.gte]: startOfDay } }
    });

    const lowStockCount = await Product.count({
      where: { stock: { [Op.lte]: sequelize.col('minStock') } }
    });

    const recentTransactions = await Transaction.findAll({
      where: { type: 'sale' },
      limit: 5,
      order: [['createdAt', 'DESC']],
      attributes: ['id', 'transactionNumber', 'totalAmount', 'createdAt', 'status', 'paymentStatus'], 
      include: [{ model: User, as: 'user', attributes: ['name'] }]
    });

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const chartRawData = await Transaction.findAll({
      where: { type: 'sale', createdAt: { [Op.gte]: sevenDaysAgo } },
      attributes: [
        [sequelize.fn('DATE', sequelize.col('createdAt')), 'date'],
        [sequelize.fn('SUM', sequelize.col('totalAmount')), 'total']
      ],
      group: [sequelize.fn('DATE', sequelize.col('createdAt'))],
      order: [[sequelize.fn('DATE', sequelize.col('createdAt')), 'ASC']],
      raw: true 
    });

    const chartData = chartRawData.map(item => ({
      date: item.date,
      amount: parseFloat(item.total)
    }));

    res.json({
      success: true,
      data: { totalSales, todayTransactions, lowStockCount, recentTransactions, chartData }
    });
  } catch (error) { next(error); }
};

// =================================================================
// 2. LAPORAN PENJUALAN & LABA RUGI (FIX TIMEZONE)
// =================================================================
const getSalesReport = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    
    if (!startDate || !endDate) {
        return res.status(400).json({ success: false, message: 'Tentukan Tanggal.' });
    }

    // ✅ FIX: Mulai dari jam 00:00:00 Lokal (Bukan Jam 8 Pagi UTC)
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0); 

    // Sampai jam 23:59:59 Lokal
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    const dateFilter = { createdAt: { [Op.between]: [start, end] } };
    const expenseFilter = { date: { [Op.between]: [startDate, endDate] } };

    const transactions = await Transaction.findAll({
      where: { type: 'sale', ...dateFilter },
      attributes: ['id', 'transactionNumber', 'createdAt', 'totalAmount'],
      include: [
        { model: User, as: 'user', attributes: ['name'] },
        { model: Customer, as: 'customer', attributes: ['name'] }, 
        {
          model: TransactionItem, as: 'items',
          attributes: ['quantity', 'price', 'subtotal'],
          include: [{ model: Product, as: 'product', attributes: ['name', 'purchasePrice', 'sku'] }]
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    const totalExpensesResult = await Expense.sum('amount', { where: expenseFilter });
    const totalExpenses = totalExpensesResult || 0;

    let totalRevenue = 0;
    let totalGrossProfit = 0;

    const reportData = transactions.map(t => {
      let trxProfit = 0;
      
      const items = t.items.map(item => {
        const sellPrice = parseFloat(item.price);
        const buyPrice = parseFloat(item.product?.purchasePrice || 0); 
        const profit = (sellPrice - buyPrice) * item.quantity;
        trxProfit += profit;
        
        return {
          name: item.product?.name || '(Item Dihapus)',
          sku: item.product?.sku || '-',
          qty: item.quantity,
          price: sellPrice,
          profit: profit
        };
      });

      totalRevenue += parseFloat(t.totalAmount);
      totalGrossProfit += trxProfit;

      return {
        id: t.id,
        transactionNumber: t.transactionNumber,
        createdAt: t.createdAt,
        customerName: t.customer?.name || 'Umum',
        user: t.user?.name || 'Admin',
        totalAmount: parseFloat(t.totalAmount),
        profit: trxProfit,
        items
      };
    });

    const netProfit = totalGrossProfit - totalExpenses;

    res.json({
      success: true,
      data: {
        period: { start: startDate, end: endDate },
        summary: { totalTransactions: transactions.length, totalRevenue, totalGrossProfit, totalExpenses, netProfit },
        transactions: reportData
      }
    });

  } catch (error) { next(error); }
};

// =================================================================
// 3. LAPORAN STOK (NILAI ASET)
// =================================================================
const getStockReport = async (req, res, next) => {
  try {
    const products = await Product.findAll({
        attributes: ['id', 'sku', 'name', 'stock', 'unit', 'purchasePrice', 'categoryId'],
        include: [{ 
            model: require('../models').Category, 
            as: 'category', 
            attributes: ['name'] 
        }],
        order: [['name', 'ASC']]
    });
    
    let totalAsset = 0;

    const stockData = products.map(p => {
      const stock = p.stock || 0;
      const purchasePrice = parseFloat(p.purchasePrice || 0);
      const assetValue = stock * purchasePrice;

      totalAsset += assetValue;

      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        categoryName: p.category?.name || 'Uncategorized',
        categoryId: p.categoryId,
        stock: stock,
        unit: p.unit,
        purchasePrice: purchasePrice,
        assetValue: assetValue
      };
    });

    res.json({
      success: true,
      data: { totalAsset, products: stockData }
    });
  } catch (error) { next(error); }
};

// =================================================================
// 4. KARTU STOK (MUTASI) - FIX DATE & GUDANG
// =================================================================
const getStockCard = async (req, res, next) => {
    try {
        const { startDate, endDate, productId, page = 1, limit = 50 } = req.query;
        const whereClause = {};

        if (startDate && endDate) {
            // ✅ FIX: Paksa mulai dari jam 00:00:00 Waktu Lokal (Bukan UTC)
            // Ini menjamin transaksi jam 01:00 pagi tetap masuk
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0); 
            
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999); 
            
            whereClause.createdAt = { [Op.between]: [start, end] };
        }
        
        if (productId) whereClause.productId = productId;

        const offset = (parseInt(page) - 1) * parseInt(limit);

        const { count, rows } = await StockMutation.findAndCountAll({
            where: whereClause,
            include: [
                { model: Product, as: 'product', attributes: ['name', 'sku', 'unit'] },
                { model: User, as: 'user', attributes: ['name'] },
                // ✅ FIX: Tampilkan nama gudang
                { model: Warehouse, as: 'warehouse', attributes: ['name'] } 
            ],
            order: [['createdAt', 'DESC']], // Urutkan dari yang terbaru
            limit: parseInt(limit),
            offset: parseInt(offset)
        });

        res.json({
            success: true,
            data: rows,
            pagination: { total: count, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(count / limit) }
        });
    } catch (error) { next(error); }
};

// =================================================================
// 5. RINGKASAN GUDANG
// =================================================================
const getStockSummary = async (req, res, next) => {
    try {
        const products = await Product.findAll({
            attributes: ['stock', 'purchasePrice'],
            where: { stock: { [Op.gt]: 0 } }
        });

        let totalAssetValue = 0;
        products.forEach(p => {
            totalAssetValue += ((p.stock || 0) * parseFloat(p.purchasePrice || 0));
        });

        res.json({
            success: true,
            summary: { totalProducts: products.length, totalAssetValue }
        });
    } catch (error) { next(error); }
};

// =================================================================
// 6. ALERT STOK KRITIS
// =================================================================
const getLowStockProducts = async (req, res, next) => {
  try {
    const products = await Product.findAll({
      where: {
        stock: { [Op.lte]: sequelize.col('minStock') },
        isActive: true
      },
      attributes: ['id', 'sku', 'name', 'stock', 'minStock', 'unit'],
      order: [['stock', 'ASC']]
    });
    res.json({ success: true, data: products });
  } catch (error) { next(error); }
};

module.exports = { 
    getDashboardSummary, 
    getSalesReport, 
    getStockReport,
    getStockCard,
    getStockSummary,
    getLowStockProducts
};