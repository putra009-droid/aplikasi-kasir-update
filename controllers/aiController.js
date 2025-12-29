const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require("fs");
require('dotenv').config();

// Pastikan GEMINI_API_KEY ada di file .env
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const scanProductImage = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Upload gambar dulu bos!" });

    // 1. Baca File Gambar
    const imagePath = req.file.path;
    const imageData = fs.readFileSync(imagePath);
    const imageBase64 = imageData.toString("base64");

    // 2. Siapkan Model
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    // 3. Prompt ke AI
    const prompt = `
      Analisa gambar produk ini. Ekstrak informasi ke format JSON:
      {
        "name": "Nama produk",
        "brand": "Merk",
        "sku": "Barcode/Angka di kemasan",
        "sellingPrice": "Harga (angka saja)",
        "description": "Deskripsi singkat"
      }
      Jika tidak ada info, kosongkan string. Output HANYA JSON valid.
    `;

    // 4. Kirim
    const result = await model.generateContent([
      prompt,
      { inlineData: { data: imageBase64, mimeType: req.file.mimetype } },
    ]);

    const response = await result.response;
    const text = response.text().replace(/```json|```/g, "").trim(); // Bersihkan markdown

    // Hapus file temp
    fs.unlinkSync(imagePath);

    res.json({ success: true, data: JSON.parse(text) });

  } catch (error) {
    console.error("AI Error:", error);
    // Tetap hapus file jika error
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ message: "Gagal membaca gambar. Coba lagi." });
  }
};

module.exports = { scanProductImage };