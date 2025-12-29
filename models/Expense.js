'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Expense extends Model {
    static associate(models) {
      // Relasi: Pengeluaran dicatat oleh User tertentu
      Expense.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    }
  }
  Expense.init({
    name: {
      type: DataTypes.STRING,
      allowNull: false
    },
    amount: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false
    },
    category: { // Contoh: Operasional, Gaji, Marketing
      type: DataTypes.STRING, 
      defaultValue: 'Operasional'
    },
    date: {
      type: DataTypes.DATEONLY, // Hanya tanggal (YYYY-MM-DD)
      defaultValue: DataTypes.NOW
    },
    notes: DataTypes.TEXT,
    userId: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'Expense',
  });
  return Expense;
};