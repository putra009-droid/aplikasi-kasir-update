'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class Customer extends Model {
    static associate(models) {
      // Perbaiki asosiasi di sini:
      Customer.hasMany(models.Transaction, {
        foreignKey: 'customerId',
        as: 'transactions' 
      });
    }
  }
  Customer.init({
    name: DataTypes.STRING,
    email: DataTypes.STRING,
    phone: DataTypes.STRING,
    address: DataTypes.TEXT,
    type: {
      type: DataTypes.ENUM('retail', 'wholesale'),
      defaultValue: 'retail'
    }
  }, {
    sequelize,
    modelName: 'Customer', // Pastikan huruf besar 'Customer'
  });
  return Customer;
};