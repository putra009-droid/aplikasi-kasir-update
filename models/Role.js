'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Role extends Model {
    static associate(models) {
      Role.hasMany(models.User, { foreignKey: 'roleId', as: 'users' });
    }
  }
  
  Role.init({
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true // Contoh: 'Superadmin', 'Kasir', 'Gudang'
    },
    // Kita simpan izin dalam bentuk Array JSON biar gampang dicentang
    // Contoh isi: ["view_dashboard", "create_transaction", "view_products"]
    permissions: {
      type: DataTypes.JSON, 
      allowNull: false,
      defaultValue: [] 
    }
  }, {
    sequelize,
    modelName: 'Role',
    tableName: 'Roles'
  });
  
  return Role;
};