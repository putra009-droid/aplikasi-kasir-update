const errorHandler = (err, req, res, next) => {
  // 1. LOGGING WAJIB: Tampilkan error lengkap di Terminal (agar programmer bisa baca)
  console.error('🔥 [SYSTEM ERROR LOG]:', err.stack || err.message);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // --- A. KATEGORI ERROR USER (SALAH INPUT) -> JADIKAN 400 ---

  // 1. Cek Kata Kunci Logika Bisnis (Dari Controller kita)
  const msgLower = message.toLowerCase();
  if (
    msgLower.includes('stok') || 
    msgLower.includes('kurang') || 
    msgLower.includes('habis') || 
    msgLower.includes('serial number') || 
    msgLower.includes('expired') ||
    msgLower.includes('wajib') ||
    msgLower.includes('tidak ditemukan') || 
    msgLower.includes('satuan')
  ) {
    statusCode = 400; // Ubah jadi Bad Request agar Frontend menampilkan pesan ini
  }

  // 2. Validasi Sequelize (Kolom kosong/salah tipe data)
  if (err.name === 'SequelizeValidationError') {
    const messages = err.errors.map(e => e.message);
    statusCode = 400;
    message = messages.join(', ');
  }

  // 3. Data Duplikat (Misal: SKU/Email sudah ada)
  if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 400;
    message = 'Data duplikat: Data ini sudah terdaftar di sistem.';
  }

  // --- B. KATEGORI ERROR TEKNIS (JANGAN DISEMBUNYIKAN) ---

  // 4. Error Struktur Database (Seperti "Too many keys", "Column not found")
  if (err.name === 'SequelizeDatabaseError') {
    statusCode = 500;
    // PENTING: Jangan ubah pesannya jadi "Internal Server Error" doang.
    // Tampilkan pesan aslinya supaya kita tahu tabel mana yang rusak.
    message = `Database Error: ${err.message}`; 
  }

  // 5. Error Koneksi Database (Mati)
  if (err.name === 'SequelizeConnectionRefusedError' || err.name === 'SequelizeConnectionError') {
    statusCode = 500;
    message = 'Gagal tersambung ke Database. Pastikan service MySQL menyala.';
  }

  // 6. Error JWT (Token)
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ success: false, message: 'Sesi tidak valid.' });
  }

  // --- C. KIRIM RESPONSE KE FRONTEND ---
  res.status(statusCode).json({
    success: false,
    message: message, // Pesan ini yang akan muncul di Toast/Alert Frontend
    // (Opsional) Kirim detail error teknis jika status 500, membantu saat Development
    originalError: statusCode === 500 ? err.message : undefined 
  });
};

module.exports = errorHandler;