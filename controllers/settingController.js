const { Setting } = require('../models');
const fs = require('fs');
const path = require('path');

// Ambil Setting (Selalu ambil ID 1)
const getSettings = async (req, res, next) => {
  try {
    let setting = await Setting.findOne();
    // Jika belum ada, buat default
    if (!setting) {
      setting = await Setting.create({});
    }
    res.json({ success: true, data: setting });
  } catch (error) { next(error); }
};

// Update Setting
const updateSettings = async (req, res, next) => {
  try {
    let setting = await Setting.findOne();
    if (!setting) setting = await Setting.create({});

    const data = { ...req.body };

    // Handle Upload Logo
    if (req.file) {
      // Hapus logo lama jika ada
      if (setting.logo) {
        const oldPath = path.join(__dirname, '..', setting.logo);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      data.logo = `/uploads/settings/${req.file.filename}`;
    }

    await setting.update(data);
    res.json({ success: true, message: 'Pengaturan disimpan', data: setting });
  } catch (error) { next(error); }
};

module.exports = { getSettings, updateSettings };