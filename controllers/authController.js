// controllers/authController.js
const { User, Warehouse, Role } = require('../models'); // ✅ Pastikan Role diimport
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// =================================================================
// 1. LOGIN (FIX: Kirim Permissions)
// =================================================================
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // 1. Cari User + Info Gudang + Info ROLE & PERMISSIONS
    const user = await User.findOne({ 
      where: { email },
      include: [
        { model: Warehouse, as: 'assignedWarehouse' },
        { model: Role, as: 'roleData' } // ✅ PENTING: Ambil data Role & Permissions
      ]
    });
    
    if (!user) {
      return res.status(401).json({ success: false, message: 'Email tidak ditemukan' });
    }

    // 2. Cek Password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Password salah' });
    }

    // 3. Ambil Permissions
    // Jika roleData ada, ambil permissions-nya. Jika tidak, array kosong.
    let permissions = [];
    if (user.roleData && user.roleData.permissions) {
        permissions = user.roleData.permissions;
    }

    // 4. Buat Token JWT
    const token = jwt.sign(
      { 
        id: user.id, 
        role: user.role, // string: 'admin' atau 'user'
        roleId: user.roleId,
        warehouseId: user.warehouseId 
      },
      process.env.JWT_SECRET || 'rahasia_anda_123',
      { expiresIn: '1d' }
    );

    // 5. Kirim Respon Lengkap ke Frontend
    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role, // String legacy
        roleName: user.roleData?.name, // Nama Jabatan (misal: Kepala Toko)
        permissions: permissions, // ✅ INI KUNCINYA: Array izin
        warehouseId: user.warehouseId,
        warehouseName: user.assignedWarehouse?.name || null
      }
    });

  } catch (error) {
    console.error("Login Error:", error);
    next(error);
  }
};

// =================================================================
// 2. REGISTER
// =================================================================
const register = async (req, res, next) => {
  try {
    const { name, email, password, role, warehouseId } = req.body;

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) return res.status(400).json({ success: false, message: 'Email sudah terdaftar' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      name,
      email,
      password: hashedPassword,
      role: role || 'user',
      warehouseId: warehouseId || null
    });

    res.status(201).json({
      success: true,
      message: 'Registrasi berhasil',
      data: { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role }
    });

  } catch (error) { next(error); }
};

// =================================================================
// 3. GET ME (FIX: Kirim Permissions saat Reload)
// =================================================================
const getMe = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, {
        include: [
            { model: Warehouse, as: 'assignedWarehouse' },
            { model: Role, as: 'roleData' } // ✅ Include Role di sini juga
        ]
    });

    if (!user) return res.status(404).json({ success: false, message: 'User tidak ditemukan' });

    res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: user.roleData?.permissions || [], // ✅ Kirim permissions
        warehouseId: user.warehouseId,
        warehouseName: user.assignedWarehouse?.name || null
      }
    });
  } catch (error) { next(error); }
};

module.exports = { login, register, getMe };