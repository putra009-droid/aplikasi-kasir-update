'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Warehouse extends Model {
    static associate(models) {
      // 1 Gudang punya banyak stok produk
      Warehouse.hasMany(models.ProductStock, { foreignKey: 'warehouseId', as: 'stocks' });
      // 1 Gudang punya banyak mutasi/transaksi
      Warehouse.hasMany(models.StockMutation, { foreignKey: 'warehouseId', as: 'mutations' });
    }
  }
  
  Warehouse.init({
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true // Contoh: "Gudang Pusat", "Toko Cabang 1"
    },
    address: DataTypes.TEXT,
    isDefault: {
      type: DataTypes.BOOLEAN,
      defaultValue: false // Penanda gudang utama
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    }
  }, {
    sequelize,
    modelName: 'Warehouse',
  });
  
  return Warehouse;
};