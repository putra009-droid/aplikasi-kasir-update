'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ProductUnit extends Model {
    static associate(models) {
      // Terhubung ke Produk Induk
      ProductUnit.belongsTo(models.Product, { foreignKey: 'productId', as: 'product' });
    }
  }
  
  ProductUnit.init({
    productId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    
    // Nama Satuan Besar (Contoh: "Dus", "Lusin", "Bal")
    name: {
      type: DataTypes.STRING,
      allowNull: false
    },
    
    // --- INTI LOGIKA PALUGADA: KONVERSI ---
    // Berapa isi satuan terkecil dalam satuan ini?
    // Contoh: Jika ini "Dus" dan isinya 24 Pcs, maka conversionFactor = 24
    conversionFactor: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      validate: { min: 1 }
    },
    
    // Barcode Khusus untuk kemasan besar ini
    barcode: {
      type: DataTypes.STRING,
      unique: true
    },
    
    // --- HARGA BERTINGKAT (TIERED PRICING) ---
    // Harga jual PER DUS untuk User Umum
    generalPrice: {
      type: DataTypes.DECIMAL(15, 2),
      defaultValue: 0
    },
    
    // Harga jual PER DUS untuk Reseller/Grosir
    wholesalePrice: {
      type: DataTypes.DECIMAL(15, 2),
      defaultValue: 0
    },
    
    // Harga jual PER DUS untuk VIP (Opsional)
    vipPrice: {
      type: DataTypes.DECIMAL(15, 2),
      defaultValue: 0
    },
    
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    }
    
  }, {
    sequelize,
    modelName: 'ProductUnit',
    indexes: [
      {
        unique: true,
        fields: ['productId', 'name'] // Mencegah duplikat nama satuan dalam 1 produk
      }
    ]
  });
  
  return ProductUnit;
};