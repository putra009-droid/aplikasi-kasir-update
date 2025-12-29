'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ProductStock extends Model {
    static associate(models) {
      ProductStock.belongsTo(models.Product, { foreignKey: 'productId', as: 'product' });
      ProductStock.belongsTo(models.Warehouse, { foreignKey: 'warehouseId', as: 'warehouse' });
    }
  }
  
  ProductStock.init({
    productId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'Products', key: 'id' }
    },
    warehouseId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'Warehouses', key: 'id' }
    },
    stock: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'ProductStock',
    indexes: [
      {
        unique: true,
        fields: ['productId', 'warehouseId'] // 1 Produk hanya punya 1 baris stok per gudang
      }
    ]
  });
  
  return ProductStock;
};