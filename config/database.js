const { Sequelize } = require('sequelize');
const path = require('path');

// ✅ KONFIGURASI SQLITE (OFFLINE)
const sequelize = new Sequelize({
  dialect: 'sqlite',
  // Simpan file database.sqlite di luar folder config (naik satu level ke root backend)
  storage: path.join(__dirname, '../database.sqlite'), 
  logging: false // Set true jika ingin melihat log SQL di terminal
});

const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ SQLite Database connection established successfully.');
    console.log(`📂 Database Location: ${path.join(__dirname, '../database.sqlite')}`);
    return true;
  } catch (error) {
    console.error('\n❌ Unable to connect to the SQLite database:', error);
    return false;
  }
};

module.exports = { sequelize, testConnection };