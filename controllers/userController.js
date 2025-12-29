// controllers/userController.js
const { User, Role, Warehouse } = require('../models');
const bcrypt = require('bcryptjs');

// 1. GET ALL USERS (Lengkap dengan Nama Role & Gudang)
const getUsers = async (req, res, next) => {
  try {
    const users = await User.findAll({
      attributes: { exclude: ['password'] },
      include: [
        { model: Role, as: 'roleData', attributes: ['id', 'name'] },
        { model: Warehouse, as: 'assignedWarehouse', attributes: ['id', 'name'] }
      ]
    });
    res.json({ success: true, data: users });
  } catch (error) { next(error); }
};

// 2. CREATE USER (Admin Panel)
const createUser = async (req, res, next) => {
  try {
    // ✅ FIX: Tangkap roleId dan warehouseId dari input
    const { name, email, password, roleId, warehouseId } = req.body;

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) return res.status(400).json({ message: 'Email sudah terdaftar' });

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({ 
        name, 
        email, 
        password: hashedPassword, 
        role: 'user', // Default legacy string
        roleId: roleId || null, // ✅ Simpan ID Jabatan (PENTING!)
        warehouseId: warehouseId || null // ✅ Simpan ID Gudang
    });

    res.status(201).json({ success: true, message: 'User berhasil dibuat', data: user });
  } catch (error) { next(error); }
};

// 3. UPDATE USER (Edit)
const updateUser = async (req, res, next) => {
  try {
    // ✅ FIX: Tangkap roleId dan warehouseId
    const { name, email, password, roleId, warehouseId } = req.body;
    
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'User tidak ditemukan' });

    // Update data standard
    if (name) user.name = name;
    if (email) user.email = email;
    
    // ✅ FIX: Update Jabatan & Gudang (INILAH YANG KURANG TADI)
    if (roleId) user.roleId = roleId;
    if (warehouseId !== undefined) user.warehouseId = warehouseId || null;

    // Update password jika diisi
    if (password && password.trim() !== "") {
        user.password = await bcrypt.hash(password, 10);
    }

    await user.save();
    res.json({ success: true, message: 'Data user diperbarui' });
  } catch (error) { next(error); }
};

// 4. DELETE USER
const deleteUser = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'User tidak ditemukan' });
    await user.destroy();
    res.json({ success: true, message: 'User dihapus' });
  } catch (error) { next(error); }
};

module.exports = { getUsers, createUser, updateUser, deleteUser };