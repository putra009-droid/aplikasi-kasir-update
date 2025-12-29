const { Coa, Journal, JournalDetail, sequelize } = require('../models');

// 1. SETUP COA
const setupInitialCOA = async (req, res, next) => {
  try {
    const count = await Coa.count();
    if (count > 0) return res.status(400).json({ message: 'Data Akun COA sudah ada.' });

    const initialAccounts = [
      { code: '1-1001', name: 'Kas Tunai (Kasir)', type: 'ASSET', normalBalance: 'DEBIT' },
      { code: '1-1002', name: 'Bank BCA', type: 'ASSET', normalBalance: 'DEBIT' },
      { code: '1-1201', name: 'Piutang Usaha (Customer)', type: 'ASSET', normalBalance: 'DEBIT' },
      { code: '1-1301', name: 'Persediaan Barang Dagang', type: 'ASSET', normalBalance: 'DEBIT' },
      { code: '2-2001', name: 'Hutang Usaha (Supplier)', type: 'LIABILITY', normalBalance: 'CREDIT' },
      { code: '3-3001', name: 'Modal Awal Owner', type: 'EQUITY', normalBalance: 'CREDIT' },
      { code: '3-3002', name: 'Laba Ditahan', type: 'EQUITY', normalBalance: 'CREDIT' },
      { code: '4-4001', name: 'Pendapatan Penjualan', type: 'REVENUE', normalBalance: 'CREDIT' },
      { code: '4-4002', name: 'Diskon Penjualan', type: 'REVENUE', normalBalance: 'DEBIT' },
      { code: '5-5001', name: 'Harga Pokok Penjualan (HPP)', type: 'EXPENSE', normalBalance: 'DEBIT' },
      { code: '6-6001', name: 'Beban Gaji Karyawan', type: 'EXPENSE', normalBalance: 'DEBIT' },
      { code: '6-6002', name: 'Beban Listrik & Air', type: 'EXPENSE', normalBalance: 'DEBIT' },
      { code: '6-6003', name: 'Beban Sewa Toko', type: 'EXPENSE', normalBalance: 'DEBIT' },
      { code: '6-6004', name: 'Beban Operasional Lainnya', type: 'EXPENSE', normalBalance: 'DEBIT' },
      { code: '6-6005', name: 'Selisih Stok (Opname)', type: 'EXPENSE', normalBalance: 'DEBIT' }
    ];

    await Coa.bulkCreate(initialAccounts);
    res.json({ success: true, message: 'Setup Akuntansi Berhasil!', data: initialAccounts });
  } catch (error) { next(error); }
};

// 2. JURNAL PENJUALAN (SALES)
const createSalesJournal = async (transactionId, trxNumber, totalAmount, totalCost, userId, t) => {
    const coaCash = await Coa.findOne({ where: { code: '1-1001' }, transaction: t }); 
    const coaRevenue = await Coa.findOne({ where: { code: '4-4001' }, transaction: t }); 
    const coaHpp = await Coa.findOne({ where: { code: '5-5001' }, transaction: t }); 
    const coaStock = await Coa.findOne({ where: { code: '1-1301' }, transaction: t }); 

    if (!coaCash || !coaRevenue || !coaHpp || !coaStock) throw new Error("Akun COA standar hilang.");

    const journal = await Journal.create({
        journalNumber: `JRN-${trxNumber}`,
        date: new Date(),
        description: `Penjualan ${trxNumber}`,
        refType: 'SALES',
        refId: transactionId,
        totalAmount: totalAmount,
        userId: userId
    }, { transaction: t });

    const details = [
        { journalId: journal.id, coaId: coaCash.id, debit: totalAmount, credit: 0 },
        { journalId: journal.id, coaId: coaRevenue.id, debit: 0, credit: totalAmount },
        { journalId: journal.id, coaId: coaHpp.id, debit: totalCost, credit: 0 },
        { journalId: journal.id, coaId: coaStock.id, debit: 0, credit: totalCost }
    ];

    await JournalDetail.bulkCreate(details, { transaction: t });
    return journal;
};

// 3. LIHAT JURNAL
const getJournals = async (req, res, next) => {
  try {
    const journals = await Journal.findAll({
      include: [
        { model: JournalDetail, as: 'details', include: [{ model: Coa, as: 'coa', attributes: ['name', 'code', 'normalBalance'] }] }
      ],
      order: [['createdAt', 'DESC']]
    });
    res.json({ success: true, data: journals });
  } catch (error) { next(error); }
};

// 4. CATAT PENGELUARAN (EXPENSE)
const createExpense = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { coaId, amount, description } = req.body;
    const userId = req.user.id;

    const expenseAccount = await Coa.findByPk(coaId);
    if (!expenseAccount || expenseAccount.type !== 'EXPENSE') throw new Error("Akun biaya tidak valid");

    const cashAccount = await Coa.findOne({ where: { code: '1-1001' } });
    
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const count = await Journal.count({ where: { refType: 'EXPENSE' } });
    const expenseNo = `EXP-${dateStr}-${String(count + 1).padStart(3, '0')}`;

    const journal = await Journal.create({
        journalNumber: `JRN-${expenseNo}`,
        date: new Date(),
        description: description || `Biaya Operasional ${expenseNo}`,
        refType: 'EXPENSE',
        totalAmount: amount,
        userId: userId
    }, { transaction: t });

    await JournalDetail.bulkCreate([
        { journalId: journal.id, coaId: expenseAccount.id, debit: amount, credit: 0 },
        { journalId: journal.id, coaId: cashAccount.id, debit: 0, credit: amount }
    ], { transaction: t });

    await t.commit();
    res.status(201).json({ success: true, message: 'Pengeluaran berhasil dicatat', data: journal });
  } catch (error) { await t.rollback(); next(error); }
};

const getExpenseAccounts = async (req, res, next) => {
    try {
        const accounts = await Coa.findAll({ where: { type: 'EXPENSE' }, attributes: ['id', 'code', 'name'] });
        res.json({ success: true, data: accounts });
    } catch (error) { next(error); }
};

// ==========================================
// 🔥 5. FUNGSI BARU: JURNAL PEMBELIAN (PURCHASE) 🔥
// ==========================================
const createPurchaseJournal = async (transactionId, trxNumber, totalAmount, userId, t) => {
    // Cari Akun: Persediaan (Asset) & Hutang Usaha (Liability)
    const coaStock = await Coa.findOne({ where: { code: '1-1301' }, transaction: t }); // Persediaan
    const coaDebt = await Coa.findOne({ where: { code: '2-2001' }, transaction: t }); // Hutang Usaha

    if (!coaStock || !coaDebt) throw new Error("Akun Persediaan/Hutang tidak ditemukan");

    // Header Jurnal
    const journal = await Journal.create({
        journalNumber: `JRN-${trxNumber}`,
        date: new Date(),
        description: `Pembelian Stok ${trxNumber}`,
        refType: 'PURCHASE',
        refId: transactionId,
        totalAmount: totalAmount,
        userId: userId
    }, { transaction: t });

    // Detail: Persediaan Bertambah (Debit), Hutang Bertambah (Kredit)
    const details = [
        { journalId: journal.id, coaId: coaStock.id, debit: totalAmount, credit: 0 },
        { journalId: journal.id, coaId: coaDebt.id, debit: 0, credit: totalAmount }
    ];

    await JournalDetail.bulkCreate(details, { transaction: t });
    return journal;
};

module.exports = { 
    setupInitialCOA,
    createSalesJournal,
    getJournals,
    createExpense,
    getExpenseAccounts,
    createPurchaseJournal // <--- Pastikan ini ada!
};