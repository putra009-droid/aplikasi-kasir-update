const { Product, Category, ProductUnit, StockMutation, sequelize } = require('../models');
const { Op } = require('sequelize');
const fs = require('fs');
const path = require('path');

// 1. GET ALL PRODUCTS
const getProducts = async (req, res, next) => {
  try {
    let { page = 1, limit = 10, search = '', categoryId, isActive, isLowStock } = req.query;
    if (parseInt(limit) > 2000) limit = 2000;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const whereClause = {};

    if (search) {
      whereClause[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { sku: { [Op.like]: `%${search}%` } }
      ];
    }
    
    if (categoryId) whereClause.categoryId = categoryId;
    if (isActive) whereClause.isActive = isActive === 'true';
    if (isLowStock === 'true') whereClause.stock = { [Op.lte]: sequelize.col('minStock') };

    const { count, rows } = await Product.findAndCountAll({
      where: whereClause,
      include: [
        { model: Category, as: 'category', attributes: ['id', 'name'], required: false },
        { model: ProductUnit, as: 'units', required: false }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['createdAt', 'DESC']],
      distinct: true
    });

    res.json({
      success: true, data: rows,
      pagination: { total: count, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(count / limit) }
    });
  } catch (error) {
    console.error("❌ ERROR GET:", error);
    res.status(500).json({ message: "Gagal ambil data", error: error.message });
  }
};

// 2. GET SINGLE PRODUCT
const getProduct = async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id, {
      include: [
        { model: Category, as: 'category' },
        { model: ProductUnit, as: 'units' },
        { model: StockMutation, as: 'mutations', limit: 10, order: [['createdAt', 'DESC']] }
      ]
    });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ success: true, data: product });
  } catch (error) { next(error); }
};

// 3. CREATE PRODUCT
const createProduct = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    let thumbnail = null;
    if (req.file) thumbnail = `/uploads/products/${req.file.filename}`;

    const initialStock = parseInt(req.body.stock || 0);

    const newProduct = await Product.create({
      ...req.body,
      stock: initialStock,
      minStock: parseInt(req.body.minStock || 5),
      purchasePrice: parseFloat(req.body.purchasePrice || 0),
      sellingPrice: parseFloat(req.body.sellingPrice || 0),
      wholesalePrice: parseFloat(req.body.wholesalePrice || 0),
      thumbnail
    }, { transaction: t });

    // Catat Mutasi Awal
    if (initialStock > 0) {
      await StockMutation.create({
        productId: newProduct.id,
        type: 'IN',
        qty: initialStock,
        previousStock: 0,
        currentStock: initialStock,
        description: 'Stok Awal Produk Baru',
        atPrice: newProduct.purchasePrice
      }, { transaction: t });
    }

    if (req.body.units) {
      let unitsArray = [];
      try { unitsArray = JSON.parse(req.body.units); } catch (e) {}
      if (Array.isArray(unitsArray) && unitsArray.length > 0) {
        const unitsData = unitsArray.map(u => ({ ...u, productId: newProduct.id }));
        await ProductUnit.bulkCreate(unitsData, { transaction: t });
      }
    }
    await t.commit();
    res.status(201).json({ success: true, message: 'Produk dibuat', data: newProduct });
  } catch (error) {
    await t.rollback();
    if (req.file) fs.unlinkSync(req.file.path);
    next(error);
  }
};

// 4. UPDATE PRODUCT
const updateProduct = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) { await t.rollback(); return res.status(404).json({ message: 'Product not found' }); }

    const data = { ...req.body };
    
    // Cek jika user edit stok manual lewat form edit produk
    if (req.body.stock !== undefined) {
        const newStock = parseInt(req.body.stock);
        const oldStock = product.stock;
        const diff = newStock - oldStock;

        if (diff !== 0) {
            await StockMutation.create({
                productId: product.id,
                type: 'ADJUSTMENT',
                qty: Math.abs(diff),
                previousStock: oldStock,
                currentStock: newStock,
                description: 'Koreksi Stok Manual (Edit Produk)',
                atPrice: product.purchasePrice
            }, { transaction: t });
        }
    }

    if (req.file) {
      if (product.thumbnail) {
          const oldPath = path.join(__dirname, '..', 'public', product.thumbnail); // Fix path public
          if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      data.thumbnail = `/uploads/products/${req.file.filename}`;
    }

    await product.update(data, { transaction: t });

    if (req.body.units) {
        let unitsArray = [];
        try { unitsArray = JSON.parse(req.body.units); } catch (e) {}
        if (Array.isArray(unitsArray)) {
            await ProductUnit.destroy({ where: { productId: product.id } }, { transaction: t });
            if (unitsArray.length > 0) {
                const unitsData = unitsArray.map(u => ({ ...u, productId: product.id }));
                await ProductUnit.bulkCreate(unitsData, { transaction: t });
            }
        }
    }
    await t.commit();
    res.json({ success: true, message: 'Updated' });
  } catch (error) { await t.rollback(); next(error); }
};

// 5. DELETE PRODUCT
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.thumbnail) {
        const filePath = path.join(__dirname, '..', 'public', product.thumbnail); // Fix path public
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    await product.destroy();
    res.json({ success: true, message: 'Deleted' });
  } catch (error) { next(error); }
};

// 6. UPDATE STOCK (CCTV + AVERAGE COST) - Endpoint Spesifik
const updateStock = async (req, res, next) => {
   const t = await sequelize.transaction();
   try {
     const { stock, reason, buyPrice } = req.body; 
     
     const product = await Product.findByPk(req.params.id);
     if(!product) { await t.rollback(); return res.status(404).json({message: 'Produk tidak ada'}); }

     const oldStock = parseInt(product.stock);
     const newStock = parseInt(stock);
     const diff = newStock - oldStock; 

     let updateData = { stock: newStock };

     // --- LOGIKA AVERAGE COST (Hanya Jika Barang Masuk & Ada Harga Beli) ---
     if (diff > 0 && buyPrice && parseFloat(buyPrice) > 0) {
        const incomingQty = diff;
        const incomingPrice = parseFloat(buyPrice);
        const currentPrice = parseFloat(product.purchasePrice || 0);

        const totalOldValue = oldStock * currentPrice;
        const totalNewValue = incomingQty * incomingPrice;
        const totalStock = oldStock + incomingQty;
        
        const newAverageHPP = totalStock > 0 ? (totalOldValue + totalNewValue) / totalStock : incomingPrice;
        
        updateData.purchasePrice = newAverageHPP;
     }

     if (diff !== 0) {
        // Catat di CCTV
        await StockMutation.create({
            productId: product.id,
            type: diff > 0 ? 'IN' : (diff < 0 ? 'OUT' : 'ADJUSTMENT'),
            qty: Math.abs(diff),
            previousStock: oldStock,
            currentStock: newStock,
            description: reason || (diff > 0 ? 'Restock Barang' : 'Koreksi Stok'),
            atPrice: (diff > 0 && buyPrice) ? parseFloat(buyPrice) : product.purchasePrice,
            userId: req.user?.id || null // Catat User ID pelakunya
        }, { transaction: t });

        await product.update(updateData, { transaction: t });
     }

     await t.commit();
     res.json({ 
        success: true, 
        message: diff > 0 && updateData.purchasePrice 
            ? 'Stok & HPP Rata-rata berhasil diupdate!' 
            : 'Stok berhasil diupdate!' 
     });

   } catch(e) { 
       await t.rollback();
       next(e); 
   }
};

// 7. IMPORT PRODUCTS
const importProducts = async (req, res, next) => {
  try {
    const { products } = req.body;
    if (!products || !Array.isArray(products)) throw new Error("Format salah");
    const t = await sequelize.transaction();
    try {
        await Product.bulkCreate(products, {
           updateOnDuplicate: ['name', 'sellingPrice', 'stock', 'sku', 'purchasePrice'],
           transaction: t, validate: false
        });
        await t.commit();
        res.json({ success: true, message: `Import sukses: ${products.length} data` });
    } catch (err) { await t.rollback(); throw err; }
  } catch (error) {
    console.error("Import Error:", error.message);
    res.status(500).json({ message: "Gagal Import", error: error.message });
  }
};

module.exports = { getProducts, getProduct, createProduct, updateProduct, deleteProduct, updateStock, importProducts };