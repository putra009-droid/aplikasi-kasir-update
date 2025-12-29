'use strict';
const { Model } = require('sequelize');
const bcrypt = require('bcryptjs');

module.exports = (sequelize, DataTypes) => {
  class User extends Model {
    static associate(models) {
      // Relasi Lama: User punya banyak Transaksi
      User.hasMany(models.Transaction, {
        foreignKey: 'userId',
        as: 'transactions'
      });

      // Relasi Role (Dynamic Permission)
      User.belongsTo(models.Role, { 
        foreignKey: 'roleId', 
        as: 'roleData' 
      });

      // ✅ TAMBAHAN BARU: Relasi ke Warehouse (Gudang)
      // User 'assignedWarehouse' adalah User ini bekerja di gudang mana
      User.belongsTo(models.Warehouse, { 
        foreignKey: 'warehouseId', 
        as: 'assignedWarehouse' 
      });
    }
  }

  User.init({
    name: DataTypes.STRING,
    email: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false
    },
    // Role Lama (Static)
    role: {
      type: DataTypes.ENUM('admin', 'user'),
      defaultValue: 'user'
    },
    // ID Role Baru
    roleId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: 'Roles', key: 'id' }
    },
    // ✅ KOLOM BARU: Penempatan Gudang
    warehouseId: {
      type: DataTypes.INTEGER,
      allowNull: true, // Null = Admin Global (Bisa akses semua)
      references: { 
        model: 'Warehouses', 
        key: 'id' 
      }
    }
  }, {
    sequelize,
    modelName: 'User',
    hooks: {
      beforeCreate: async (user) => {
        if (user.password) {
          const salt = await bcrypt.genSalt(10);
          user.password = await bcrypt.hash(user.password, salt);
        }
      },
      beforeUpdate: async (user) => {
        if (user.changed('password')) {
          const salt = await bcrypt.genSalt(10);
          user.password = await bcrypt.hash(user.password, salt);
        }
      }
    }
  });
  return User;
};