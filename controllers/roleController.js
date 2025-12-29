const { Role, User } = require('../models');

// 1. Ambil Semua Role & Izinnya
const getRoles = async (req, res) => {
    try {
        const roles = await Role.findAll({
            include: [{ model: User, as: 'users', attributes: ['name'] }]
        });
        res.json({ success: true, data: roles });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// 2. Buat Role Baru (Misal: "Supervisor")
const createRole = async (req, res) => {
    try {
        const { name, permissions } = req.body;
        const newRole = await Role.create({ name, permissions: permissions || [] });
        res.json({ success: true, data: newRole });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// 3. Update Izin (Saat Superadmin Klik Simpan Centangan)
const updateRolePermissions = async (req, res) => {
    try {
        const { id } = req.params;
        const { permissions } = req.body; // Array string ['pos.view', 'product.edit']

        const role = await Role.findByPk(id);
        if (!role) return res.status(404).json({ message: "Role tidak ditemukan" });

        role.permissions = permissions;
        await role.save();

        res.json({ success: true, message: "Izin akses berhasil disimpan!", data: role });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = { getRoles, createRole, updateRolePermissions };