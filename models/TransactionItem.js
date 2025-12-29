'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class TransactionItem extends Model {
    static associate(models) {
      TransactionItem.belongsTo(models.Transaction, { foreignKey: 'transactionId', as: 'transaction' });
      TransactionItem.belongsTo(models.Product, { foreignKey: 'productId', as: 'product' });
    }
  }
  
  TransactionItem.init({
    transactionId: DataTypes.INTEGER,
    productId: DataTypes.INTEGER,
    
    quantity: DataTypes.INTEGER, 
    
    // Harga Jual (ke Pelanggan)
    price: DataTypes.DECIMAL(15, 2),

    // ✅ WAJIB ADA: Diskon per barang & Catatan (Sesuai Fitur POS)
    discount: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
    note: { type: DataTypes.TEXT, allowNull: true },

    // ✅ FITUR BARU: Harga Modal (HPP)
    costPrice: {
      type: DataTypes.DECIMAL(15, 2),
      defaultValue: 0
    },

    subtotal: DataTypes.DECIMAL(15, 2),
    
    unit: { 
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'Pcs'
    },
    
    conversionFactor: {
      type: DataTypes.INTEGER,
      defaultValue: 1
    },

    // --- DATA TAMBAHAN ---
    serialNumber: {
      type: DataTypes.TEXT, 
      allowNull: true       
    },
    expiryDate: {
      type: DataTypes.DATEONLY,
      allowNull: true       
    }

  }, {
    sequelize,
    modelName: 'TransactionItem',
  });
  
  return TransactionItem;
};