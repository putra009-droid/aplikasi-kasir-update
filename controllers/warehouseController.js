const { Warehouse, Product, ProductStock, StockMutation, sequelize } = require('../models');

// 1. GET ALL WAREHOUSES
const getWarehouses = async (req, res, next) => {
  try {
    const warehouses = await Warehouse.findAll({
      include: [{ model: ProductStock, as: 'stocks', attributes: ['id'] }]
    });
    
    const data = warehouses.map(w => ({
      id: w.id,
      name: w.name,
      address: w.address,
      type: w.isDefault ? 'Pusat' : 'Cabang',
      totalItems: w.stocks.length
    }));

    res.json({ success: true, data });
  } catch (error) { next(error); }
};

// 2. CREATE WAREHOUSE
const createWarehouse = async (req, res, next) => {
  try {
    const { name, address, isDefault } = req.body;
    const exist = await Warehouse.findOne({ where: { name } });
    if (exist) return res.status(400).json({ message: 'Nama gudang sudah ada!' });

    const warehouse = await Warehouse.create({
      name,
      address,
      isDefault: isDefault || false
    });

    res.status(201).json({ success: true, message: 'Gudang baru berhasil dibuat', data: warehouse });
  } catch (error) { next(error); }
};

// 3. GET WAREHOUSE STOCK
const getWarehouseStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const stocks = await ProductStock.findAll({
      where: { warehouseId: id },
      include: [{ model: Product, as: 'product', attributes: ['name', 'sku', 'unit'] }],
      order: [[{ model: Product, as: 'product' }, 'name', 'ASC']]
    });

    res.json({ success: true, data: stocks });
  } catch (error) { next(error); }
};

// 4. TRANSFER STOCK
const transferStock = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { productId, fromWarehouseId, toWarehouseId, qty, reason } = req.body;
    const userId = req.user.id;
    const quantity = parseInt(qty);

    if (quantity <= 0) throw new Error("Jumlah transfer harus lebih dari 0");
    if (fromWarehouseId === toWarehouseId) throw new Error("Gudang asal dan tujuan tidak boleh sama");

    // A. Cek Gudang Asal
    const sourceStock = await ProductStock.findOne({
      where: { productId, warehouseId: fromWarehouseId },
      transaction: t, lock: true
    });

    if (!sourceStock || sourceStock.stock < quantity) {
      throw new Error(`Stok tidak cukup di gudang asal! Sisa: ${sourceStock ? sourceStock.stock : 0}`);
    }

    // B. Cek Gudang Tujuan
    let destStock = await ProductStock.findOne({
      where: { productId, warehouseId: toWarehouseId },
      transaction: t, lock: true
    });

    if (!destStock) {
      destStock = await ProductStock.create({
        productId,
        warehouseId: toWarehouseId,
        stock: 0
      }, { transaction: t });
    }

    // C. Eksekusi
    await sourceStock.decrement('stock', { by: quantity, transaction: t });
    await destStock.increment('stock', { by: quantity, transaction: t });

    // D. Catat Mutasi
    await StockMutation.create({
      productId, warehouseId: fromWarehouseId, userId,
      type: 'TRANSFER', qty: quantity,
      previousStock: sourceStock.stock,
      currentStock: sourceStock.stock - quantity,
      description: `Kirim ke Gudang ID ${toWarehouseId}. Alasan: ${reason || '-'}`
    }, { transaction: t });

    await StockMutation.create({
      productId, warehouseId: toWarehouseId, userId,
      type: 'TRANSFER', qty: quantity,
      previousStock: destStock.stock,
      currentStock: destStock.stock + quantity,
      description: `Terima dari Gudang ID ${fromWarehouseId}`
    }, { transaction: t });

    await t.commit();
    res.json({ success: true, message: 'Transfer stok berhasil!' });

  } catch (error) { await t.rollback(); next(error); }
};

// ==========================================================
// 🔥 5. INITIAL MIGRATION (TOMBOL AJAIB POSTMAN) 🔥
// ==========================================================
const migrateInitialData = async (req, res, next) => {
    const t = await sequelize.transaction();
    try {
        // A. Buat Gudang Pusat jika belum ada
        const [warehouse, created] = await Warehouse.findOrCreate({
            where: { isDefault: true },
            defaults: { 
                name: 'Gudang Pusat', 
                address: 'Kantor Utama', 
                isDefault: true 
            },
            transaction: t
        });

        // B. Ambil semua produk yang ada
        const products = await Product.findAll({ transaction: t });
        let count = 0;

        // C. Loop produk -> Pindahkan stok lama ke ProductStock
        for (const p of products) {
            // Cek apakah produk ini sudah punya data di ProductStock?
            const exists = await ProductStock.findOne({
                where: { productId: p.id, warehouseId: warehouse.id },
                transaction: t
            });

            if (!exists) {
                // Jika belum ada, buat baru dan isi stoknya sesuai data lama
                await ProductStock.create({
                    productId: p.id,
                    warehouseId: warehouse.id,
                    stock: p.stock || 0 
                }, { transaction: t });
                count++;
            }
        }

        await t.commit();
        res.json({ 
            success: true, 
            message: `Migrasi Berhasil! Gudang: '${warehouse.name}'. Produk dimigrasi: ${count}` 
        });

    } catch (error) {
        await t.rollback();
        next(error);
    }
};

module.exports = {
  getWarehouses,
  createWarehouse,
  getWarehouseStock,
  transferStock,
  migrateInitialData // <--- Pastikan ini di-export
};