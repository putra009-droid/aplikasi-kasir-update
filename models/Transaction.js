'use strict';
const { Model } = require('sequelize');
const { v4: uuidv4 } = require('uuid');

module.exports = (sequelize, DataTypes) => {
  class Transaction extends Model {
    static associate(models) {
      Transaction.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
      Transaction.belongsTo(models.Customer, { foreignKey: 'customerId', as: 'customer' });
      Transaction.hasMany(models.TransactionItem, { foreignKey: 'transactionId', as: 'items' });
    }
  }
  Transaction.init({
    uuid: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4, 
      unique: true
    },
    transactionNumber: {
      type: DataTypes.STRING,
      unique: true
    },
    userId: DataTypes.INTEGER,
    customerId: DataTypes.INTEGER,
    type: DataTypes.ENUM('sale', 'purchase'),
    
    // ✅ FITUR KEUANGAN LENGKAP (Pastikan kolom ini ada di Database)
    subTotal: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },   // Total Barang (Kotor)
    discount: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },   // Diskon Global
    taxRate: { type: DataTypes.DECIMAL(5, 2), defaultValue: 0 },     // Rate PPN (11%)
    tax: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },        // Nominal PPN
    totalAmount: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 }, // Grand Total (Bersih)
    
    amountReceived: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 }, // Uang Diterima
    status: {
      type: DataTypes.ENUM('pending', 'completed', 'cancelled'),
      defaultValue: 'completed'
    },
    paymentStatus: {
      type: DataTypes.ENUM('paid', 'unpaid', 'partial'),
      defaultValue: 'paid'
    },
    transactionDate: DataTypes.DATE,
    notes: DataTypes.TEXT,
    source: { type: DataTypes.STRING, defaultValue: 'web' }
  }, {
    sequelize,
    modelName: 'Transaction',
  });
  return Transaction;
};