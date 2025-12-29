const { StockAdjustment, Product, User, sequelize } = require('../models'); // ✅ Tambahkan sequelize

// 1. GET ALL ADJUSTMENTS (Riwayat Opname)
const getAdjustments = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query; // ✅ Tambahkan default limit
    const offset = (page - 1) * limit;

    const adjustments = await StockAdjustment.findAndCountAll({
      include: [
        { model: Product, as: 'product', attributes: ['name', 'sku', 'unit'] },
        { model: User, as: 'user', attributes: ['name'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      success: true,
      data: adjustments.rows,
      pagination: {
        total: adjustments.count,
        page: parseInt(page),
        pages: Math.ceil(adjustments.count / limit)
      }
    });
  } catch (error) { next(error); }
};

// 2. CREATE ADJUSTMENT (Input Opname - DENGAN TRANSAKSI DB)
const createAdjustment = async (req, res, next) => {
  // ✅ Mulai Transaksi Database
  const t = await sequelize.transaction();
  
  try {
    const { productId, type, qty, reason } = req.body;
    
    // Cari produk (Lock row agar tidak diedit orang lain bersamaan)
    const product = await Product.findByPk(productId, { transaction: t, lock: true });
    
    if (!product) {
      await t.rollback();
      return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }

    const quantity = parseInt(qty);
    
    // Update Stok Produk
    if (type === 'increase') {
      product.stock += quantity;
    } else {
      // Validasi Stok Minus
      if (product.stock < quantity) {
        await t.rollback();
        return res.status(400).json({ message: `Stok tidak cukup. Sisa: ${product.stock}` });
      }
      product.stock -= quantity;
    }
    
    // Simpan Perubahan Produk
    await product.save({ transaction: t });

    // Simpan Riwayat Penyesuaian
    const adjustment = await StockAdjustment.create({
      productId,
      userId: req.user.id,
      type,
      qty: quantity,
      reason
    }, { transaction: t });

    // ✅ Commit (Simpan Permanen)
    await t.commit();

    res.status(201).json({
      success: true,
      message: 'Stok berhasil disesuaikan',
      data: adjustment
    });

  } catch (error) {
    // ❌ Rollback (Batalkan semua perubahan jika ada error)
    await t.rollback();
    next(error); 
  }
};

module.exports = { getAdjustments, createAdjustment };