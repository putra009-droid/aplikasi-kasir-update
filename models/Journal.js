'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Journal extends Model {
    static associate(models) {
      Journal.hasMany(models.JournalDetail, { foreignKey: 'journalId', as: 'details' });
      Journal.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    }
  }
  
  Journal.init({
    journalNumber: { type: DataTypes.STRING, unique: true }, // JRN-20251228-001
    date: { type: DataTypes.DATEONLY, defaultValue: DataTypes.NOW },
    description: DataTypes.TEXT,
    refType: { 
      type: DataTypes.ENUM('SALES', 'PURCHASE', 'EXPENSE', 'ADJUSTMENT', 'TRANSFER', 'OPENING'),
      allowNull: false
    },
    refId: { type: DataTypes.INTEGER, allowNull: true },
    totalAmount: DataTypes.DECIMAL(15, 2),
    userId: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'Journal',
    tableName: 'Journals'
  });
  
  return Journal;
};