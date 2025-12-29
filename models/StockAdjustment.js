'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class StockAdjustment extends Model {
    static associate(models) {
      // Relasi ke Produk (Barang apa yang di-opname)
      StockAdjustment.belongsTo(models.Product, { foreignKey: 'productId', as: 'product' });
      
      // Relasi ke User (Siapa yang melakukan opname)
      StockAdjustment.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    }
  }
  
  StockAdjustment.init({
    productId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    type: {
      type: DataTypes.ENUM('increase', 'decrease'), // Tambah (koreksi) atau Kurang (rusak)
      allowNull: false
    },
    qty: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    reason: {
      type: DataTypes.TEXT, // Alasan wajib diisi
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'StockAdjustment',
  });
  
  return StockAdjustment;
};