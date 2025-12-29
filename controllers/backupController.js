const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

// ==================================================================
// KONFIGURASI DATABASE & PATH (KHUSUS XAMPP WINDOWS)
// ==================================================================

// Lokasi mysqldump.exe (Untuk Backup)
// Tanda kutip ganda (") diperlukan agar path aman dari spasi
const DUMP_PATH = '"C:\\xampp\\mysql\\bin\\mysqldump.exe"'; 

// Lokasi mysql.exe (Untuk Restore)
const MYSQL_PATH = '"C:\\xampp\\mysql\\bin\\mysql.exe"';

const DB_USER = 'root';
const DB_PASS = ''; // Password kosong untuk default XAMPP
const DB_NAME = 'stock_app';

// ==================================================================
// 1. FUNGSI BACKUP DATABASE
// ==================================================================
const backupDatabase = (req, res) => {
    // Nama file unik berdasarkan tanggal jam
    const fileName = `backup_${DB_NAME}_${Date.now()}.sql`;
    
    // Lokasi simpan file sementara di folder backend/backups
    const backupDir = path.join(__dirname, '..', 'backups');
    const savePath = path.join(backupDir, fileName);

    // Buat folder jika belum ada
    if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
    }

    // Perintah CMD untuk menjalankan mysqldump
    const command = `${DUMP_PATH} -u ${DB_USER} ${DB_PASS ? `-p${DB_PASS}` : ''} ${DB_NAME} > "${savePath}"`;

    console.log("⏳ Sedang memproses backup...");
    console.log(`Perintah: ${command}`);

    exec(command, (error, stdout, stderr) => {
        if (error) {
            console.error(`❌ Error Backup: ${error.message}`);
            return res.status(500).json({ 
                message: "Gagal melakukan backup. Pastikan XAMPP nyala.", 
                error: error.message 
            });
        }
        
        console.log("✅ Backup Berhasil dibuat di:", savePath);

        // Kirim file ke browser untuk didownload user
        res.download(savePath, fileName, (err) => {
            if (err) {
                console.error("Gagal mengirim file:", err);
            } else {
                // Opsional: Hapus file dari server setelah didownload agar tidak menuhin harddisk
                // fs.unlinkSync(savePath); 
            }
        });
    });
};

// ==================================================================
// 2. FUNGSI RESTORE DATABASE
// ==================================================================
const restoreDatabase = (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: "File SQL tidak ditemukan! Harap upload file." });
    }

    const filePath = req.file.path;
    
    // Perintah CMD untuk menjalankan mysql import
    const command = `${MYSQL_PATH} -u ${DB_USER} ${DB_PASS ? `-p${DB_PASS}` : ''} ${DB_NAME} < "${filePath}"`;

    console.log("⏳ Sedang memproses restore...");
    console.log(`Perintah: ${command}`);

    exec(command, (error, stdout, stderr) => {
        // Hapus file upload sementara (temp) apapun hasilnya
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

        if (error) {
            console.error(`❌ Error Restore: ${error.message}`);
            return res.status(500).json({ 
                message: "Gagal Restore Database. Cek format file SQL.", 
                error: error.message 
            });
        }

        console.log("✅ Restore Database Sukses!");
        res.json({ 
            success: true, 
            message: "Database BERHASIL dikembalikan ke kondisi file backup tersebut!" 
        });
    });
};

module.exports = { backupDatabase, restoreDatabase };