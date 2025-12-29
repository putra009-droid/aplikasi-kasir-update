const db = require('./models');

const seedDatabase = async () => {
  try {
    // 1. Konek & Reset Database (Hati-hati data hilang!)
    // force: true agar tabel dibuat ulang dan bersih
    await db.sequelize.sync({ force: true }); 
    console.log('✅ Database Connected & Reset.');

    // 2. Buat ROLE 'admin'
    let adminRole = await db.Role.create({ name: 'admin' });
    console.log('✅ Role "admin" berhasil dibuat.');

    // 3. Buat GUDANG UTAMA
    let mainWarehouse = await db.Warehouse.create({
        name: 'Gudang Pusat',
        location: 'Jakarta',
        description: 'Gudang Utama System'
    });
    console.log('✅ Gudang Pusat berhasil dibuat.');

    // 4. Buat User Admin Baru
    // KITA KIRIM PASSWORD POLOS SAJA ('123456')
    // Biarkan Hooks di models/User.js yang melakukan hashing
    await db.User.create({
      name: 'Super Admin',
      email: 'admin@gmail.com',
      password: '123456', // <--- PASSWORD MENTAH
      role: 'admin',
      roleId: adminRole.id, 
      warehouseId: mainWarehouse.id
    });

    console.log('🎉 SUKSES! User Admin berhasil dibuat.');
    console.log('📧 Email: admin@gmail.com');
    console.log('🔑 Pass : 123456');

  } catch (error) {
    console.error('❌ Gagal Seeding:', error);
  } finally {
    process.exit(); 
  }
};

seedDatabase();