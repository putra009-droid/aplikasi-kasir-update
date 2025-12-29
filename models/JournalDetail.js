'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class JournalDetail extends Model {
    static associate(models) {
      JournalDetail.belongsTo(models.Journal, { foreignKey: 'journalId', as: 'journal' });
      JournalDetail.belongsTo(models.Coa, { foreignKey: 'coaId', as: 'coa' });
    }
  }
  
  JournalDetail.init({
    journalId: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'Journals', key: 'id' } },
    coaId: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'Coas', key: 'id' } },
    debit: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
    credit: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 }
  }, {
    sequelize,
    modelName: 'JournalDetail',
    tableName: 'JournalDetails'
  });
  
  return JournalDetail;
};