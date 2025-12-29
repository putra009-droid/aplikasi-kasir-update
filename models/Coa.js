'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Coa extends Model {
    static associate(models) {
      Coa.hasMany(models.JournalDetail, { foreignKey: 'coaId', as: 'journals' });
    }
  }
  
  Coa.init({
    code: { type: DataTypes.STRING, allowNull: false, unique: true }, // Cth: 1-1001
    name: { type: DataTypes.STRING, allowNull: false }, // Cth: Kas Besar
    type: { 
      type: DataTypes.ENUM('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE'),
      allowNull: false
    },
    normalBalance: { // Saldo normal (DEBIT/KREDIT)
      type: DataTypes.ENUM('DEBIT', 'CREDIT'),
      allowNull: false
    },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true }
  }, {
    sequelize,
    modelName: 'Coa',
    tableName: 'Coas'
  });
  
  return Coa;
};