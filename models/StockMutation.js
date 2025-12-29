'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class StockMutation extends Model {
    static associate(models) {
      // Relasi: Setiap catatan mutasi milik 1 Produk
      StockMutation.belongsTo(models.Product, { foreignKey: 'productId', as: 'product' });
      
      // Relasi ke User (Agar tahu siapa pelakunya)
      StockMutation.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });

      // ✅ TAMBAHAN BARU: Relasi ke Gudang (Agar tahu kejadiannya di gudang mana)
      StockMutation.belongsTo(models.Warehouse, { foreignKey: 'warehouseId', as: 'warehouse' });
    }
  }

  StockMutation.init({
    productId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'Products', key: 'id' },
      onDelete: 'CASCADE'
    },
    
    // ✅ TAMBAHAN BARU: Kolom Warehouse ID
    warehouseId: {
      type: DataTypes.INTEGER,
      allowNull: true, // Boleh null untuk data lama (backward compatibility)
      references: { model: 'Warehouses', key: 'id' }
    },

    userId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: 'Users', key: 'id' }
    },
    
    // ✅ UPDATE: Tambahkan tipe 'TRANSFER'
    type: {
      type: DataTypes.ENUM('IN', 'OUT', 'ADJUSTMENT', 'TRANSFER'),
      allowNull: false
    },
    
    qty: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    previousStock: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    currentStock: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    description: {
      type: DataTypes.STRING,
      allowNull: true
    },
    atPrice: {
      type: DataTypes.DECIMAL(15, 2),
      defaultValue: 0
    }
  }, {
    sequelize,
    modelName: 'StockMutation',
    tableName: 'StockMutations'
  });

  return StockMutation;
};