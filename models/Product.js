'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Product extends Model {
    static associate(models) {
      // 1. Relasi ke Kategori
      Product.belongsTo(models.Category, { foreignKey: 'categoryId', as: 'category' });
      
      // 2. Relasi ke Gambar
      Product.hasMany(models.ProductImage, { foreignKey: 'productId', as: 'productImages' });
      
      // 3. Relasi ke Item Transaksi
      Product.hasMany(models.TransactionItem, { foreignKey: 'productId', as: 'transactionItems' });
      
      // 4. Relasi ke Satuan Unit
      Product.hasMany(models.ProductUnit, { foreignKey: 'productId', as: 'units', onDelete: 'CASCADE' });

      // 5. Relasi ke Mutasi Stok (CCTV Barang)
      Product.hasMany(models.StockMutation, { foreignKey: 'productId', as: 'mutations' });

      // ✅ 6. TAMBAHAN BARU: Relasi ke Stok Per Gudang
      Product.hasMany(models.ProductStock, { foreignKey: 'productId', as: 'warehouseStocks' });
    }
  }
  
  Product.init({
    uuid: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      unique: true
    },
    sku: { type: DataTypes.STRING, unique: true },
    name: DataTypes.STRING,
    
    // Fitur Lokasi Rak (Tetap dipertahankan untuk referensi cepat)
    location: { 
      type: DataTypes.STRING, 
      defaultValue: '-', 
      allowNull: true 
    },

    description: DataTypes.TEXT,
    
    // --- STOK GLOBAL (TOTAL NASIONAL) ---
    // Kita tetap pakai ini sebagai 'Cache' total stok dari semua gudang
    stock: { type: DataTypes.INTEGER, defaultValue: 0 },
    
    minStock: { type: DataTypes.INTEGER, defaultValue: 5 },
    unit: DataTypes.STRING, 
    
    purchasePrice: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
    sellingPrice: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
    wholesalePrice: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
    
    // --- FITUR SULTAN (OPTIONAL) ---
    needSN: { type: DataTypes.BOOLEAN, defaultValue: false },
    needExpiry: { type: DataTypes.BOOLEAN, defaultValue: false },

    hasDimensions: { type: DataTypes.BOOLEAN, defaultValue: false },
    length: DataTypes.DECIMAL(10, 2),
    width: DataTypes.DECIMAL(10, 2),
    height: DataTypes.DECIMAL(10, 2),
    weight: DataTypes.DECIMAL(10, 2),
    
    categoryId: DataTypes.INTEGER,
    brand: DataTypes.STRING,
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
    thumbnail: DataTypes.STRING,
    
    lastModified: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
  }, {
    sequelize,
    modelName: 'Product',
    tableName: 'Products', 
    hooks: {
      beforeUpdate: (product) => {
        product.lastModified = new Date();
      }
    }
  });
  return Product;
};