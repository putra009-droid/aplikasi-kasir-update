'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Setting extends Model {
    static associate(models) {}
  }
  Setting.init({
    storeName: { type: DataTypes.STRING, defaultValue: 'Toko Saya' },
    address: DataTypes.TEXT,
    phone: DataTypes.STRING,
    logo: DataTypes.STRING,
    paperSize: { type: DataTypes.STRING, defaultValue: '58mm' },
    footerMessage: { type: DataTypes.STRING, defaultValue: 'Terima Kasih' },
    
    // --- KOLOM BARU UNTUK ON/OFF FITUR HUTANG ---
    enableDebt: { 
      type: DataTypes.BOOLEAN, 
      defaultValue: true // Default Aktif
    }
    
  }, {
    sequelize,
    modelName: 'Setting',
  });
  return Setting;
};