const { 
  Transaction, TransactionItem, Product, ProductUnit, ProductStock, 
  Customer, User, StockMutation, sequelize 
} = require('../models');
const { Op } = require('sequelize');
const { v4: uuidv4 } = require('uuid'); 
// Pastikan file accountingController ada, jika tidak, hapus baris require & pemanggilannya di bawah
const { createSalesJournal, createPurchaseJournal } = require('./accountingController');

// =================================================================
// 1. CREATE TRANSACTION (FIXED)
// =================================================================
const createTransaction = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { 
      customerId, items, type, notes, paymentStatus, 
      amountReceived, status, warehouseId, 
      taxRate = 0, discount = 0 // ✅ Menerima Diskon Global & Pajak dari Frontend
    } = req.body;
    
    const user = req.user;
    const userId = user.id;
    const transactionType = type || 'sale'; 
    const ENABLE_ACCOUNTING = true; // Set false jika tidak pakai jurnal

    // 1. Cek Customer
    let customer = null;
    let priceTier = 'general'; 
    if (customerId) {
      customer = await Customer.findByPk(customerId, { transaction: t });
      if (!customer) throw new Error("Customer tidak ditemukan");
      if (customer.type === 'wholesale') priceTier = 'wholesale';
    }

    // 2. Tentukan Gudang
    let targetWarehouseId = 1; 
    if (user.warehouseId) targetWarehouseId = user.warehouseId;
    else if (warehouseId) targetWarehouseId = parseInt(warehouseId);

    let subTotalTransaction = 0; 
    let totalTransactionCost = 0;
    const processItems = [];
    const mutationLogs = []; 

    // 3. Loop Items
    for (const item of items) {
      const product = await Product.findByPk(item.productId, { 
        include: [{ model: ProductUnit, as: 'units' }], 
        transaction: t, lock: true 
      });
      if (!product) throw new Error(`Produk ID ${item.productId} tidak ditemukan`);

      if (product.needSN && !item.serialNumber) throw new Error(`Produk '${product.name}' butuh Serial Number!`);
      if (product.needExpiry && !item.expiryDate) throw new Error(`Produk '${product.name}' butuh Tanggal Expired!`);

      const currentCostPrice = parseFloat(product.purchasePrice || 0);

      // Hitung Harga Dasar & Satuan
      let conversionFactor = 1;
      let basePrice = 0; 
      let selectedUnitName = product.unit;

      if (item.unit && item.unit !== product.unit) {
        const unitData = product.units ? product.units.find(u => u.name === item.unit) : null;
        if (!unitData) throw new Error(`Satuan '${item.unit}' tidak ditemukan`);
        conversionFactor = unitData.conversionFactor;
        selectedUnitName = unitData.name;
        if (priceTier === 'wholesale') basePrice = unitData.wholesalePrice;
        else if (priceTier === 'vip' && unitData.vipPrice > 0) basePrice = unitData.vipPrice;
        else basePrice = unitData.generalPrice;
      } else {
        if (priceTier === 'wholesale') basePrice = product.wholesalePrice;
        else basePrice = product.sellingPrice;
      }
      if (parseFloat(basePrice) <= 0) basePrice = item.price || 0; 

      // ✅ Hitung Harga Nett per Item (Base - Diskon Item)
      const itemDiscount = parseFloat(item.discount || 0); 
      const finalPrice = parseFloat(basePrice) - itemDiscount; 

      const qtyRequest = parseInt(item.quantity);
      const totalQtyBaseUnit = qtyRequest * conversionFactor; 

      // Cek & Update Stok
      let warehouseStock = await ProductStock.findOne({ where: { productId: product.id, warehouseId: targetWarehouseId }, transaction: t });
      if (!warehouseStock) warehouseStock = await ProductStock.create({ productId: product.id, warehouseId: targetWarehouseId, stock: 0 }, { transaction: t });
      let previousStock = warehouseStock.stock;
      
      if (transactionType === 'sale') {
        if (warehouseStock.stock < totalQtyBaseUnit) throw new Error(`Stok ${product.name} kurang!`);
        await warehouseStock.decrement('stock', { by: totalQtyBaseUnit, transaction: t });
        await product.decrement('stock', { by: totalQtyBaseUnit, transaction: t });
        mutationLogs.push({
            productId: product.id, warehouseId: targetWarehouseId, type: 'OUT', qty: totalQtyBaseUnit,
            previousStock: previousStock, currentStock: previousStock - totalQtyBaseUnit,
            description: `Penjualan Kasir`, atPrice: currentCostPrice, userId: userId
        });
      } else {
        await warehouseStock.increment('stock', { by: totalQtyBaseUnit, transaction: t });
        await product.increment('stock', { by: totalQtyBaseUnit, transaction: t });
        mutationLogs.push({
            productId: product.id, warehouseId: targetWarehouseId, type: 'IN', qty: totalQtyBaseUnit,
            previousStock: previousStock, currentStock: previousStock + totalQtyBaseUnit,
            description: `Pembelian Langsung`, atPrice: currentCostPrice, userId: userId
        });
      }

      const rowSubtotal = finalPrice * qtyRequest;
      subTotalTransaction += rowSubtotal;
      totalTransactionCost += (currentCostPrice * totalQtyBaseUnit); 

      // Masukkan ke Array Detail (Siap Simpan)
      processItems.push({
        productId: product.id, quantity: qtyRequest, 
        price: basePrice, discount: itemDiscount, // Simpan Harga Asli & Diskon
        costPrice: currentCostPrice, subtotal: rowSubtotal, unit: selectedUnitName,        
        conversionFactor: conversionFactor, serialNumber: item.serialNumber || null, expiryDate: item.expiryDate || null,
        note: item.note || null
      });
    }

    // 🔥 4. HITUNG GRAND TOTAL (Diskon Global + PPN) 🔥
    const globalDiscount = parseFloat(discount || 0);
    const taxBase = Math.max(0, subTotalTransaction - globalDiscount); // Dasar Pengenaan Pajak
    const taxAmount = taxBase * (parseFloat(taxRate) / 100); 
    const finalGrandTotal = taxBase + taxAmount; 

    // Generate Nomor Transaksi
    const prefix = transactionType === 'purchase' ? 'PO' : 'TRX';
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const startOfDay = new Date(); startOfDay.setHours(0,0,0,0);
    const lastTransaction = await Transaction.findOne({
        where: { createdAt: { [Op.gte]: startOfDay }, type: transactionType },
        order: [['createdAt', 'DESC']], attributes: ['transactionNumber'], transaction: t, lock: true
    });
    let nextSequence = 1;
    if (lastTransaction && lastTransaction.transactionNumber) {
        const parts = lastTransaction.transactionNumber.split('-');
        const lastSeq = parseInt(parts[parts.length - 1]);
        if (!isNaN(lastSeq)) nextSequence = lastSeq + 1;
    }
    const number = `${prefix}-${dateStr}-${String(nextSequence).padStart(4, '0')}`;

    // ✅ SIMPAN HEADER TRANSAKSI
    const newTransaction = await Transaction.create({
      uuid: uuidv4(),
      transactionNumber: number,
      userId, customerId: customerId || null, type: transactionType,
      subTotal: subTotalTransaction, 
      discount: globalDiscount,
      taxRate: parseFloat(taxRate), 
      tax: taxAmount,                
      totalAmount: finalGrandTotal,  
      amountReceived: parseFloat(amountReceived || 0),
      status: status || 'completed', paymentStatus: paymentStatus || 'paid', 
      transactionDate: new Date(), source: 'web', notes
    }, { transaction: t });

    // ✅ SIMPAN DETAIL ITEM
    await TransactionItem.bulkCreate(processItems.map(i => ({ ...i, transactionId: newTransaction.id })), { transaction: t });
    
    // Simpan Mutasi
    if (mutationLogs.length > 0) {
        await StockMutation.bulkCreate(mutationLogs.map(log => ({ ...log, description: `${log.description} ${number}` })), { transaction: t });
    }

    // Jurnal Akuntansi (Optional)
    if (ENABLE_ACCOUNTING && transactionType === 'sale' && (status === 'completed' || !status)) {
        try { await createSalesJournal(newTransaction.id, number, finalGrandTotal, totalTransactionCost, userId, t); } 
        catch (e) { console.error("Jurnal Error:", e.message); }
    }
    if (ENABLE_ACCOUNTING && transactionType === 'purchase' && status === 'completed') {
         try { await createPurchaseJournal(newTransaction.id, number, finalGrandTotal, userId, t); } 
         catch (e) { console.error("Jurnal Error:", e.message); }
    }

    await t.commit(); 
    const fullData = await Transaction.findByPk(newTransaction.id, {
        include: [{ model: TransactionItem, as: 'items', include: [{model: Product, as: 'product'}] }, { model: Customer, as: 'customer' }, { model: User, as: 'user', attributes: ['name'] }]
    });
    res.status(201).json({ success: true, message: 'Transaksi berhasil', data: fullData });

  } catch (error) { if (t) await t.rollback(); next(error); }
};

// ... Fungsi Lain (getTransactions, getTransaction, payDebt, dll) biarkan saja seperti sebelumnya ...
const getTransactions = async (req, res, next) => { try { const { paymentStatus, type, customerId, page = 1, limit = 50, startDate, endDate } = req.query; let where = {}; if (type) where.type = type; if (customerId) where.customerId = customerId; if (paymentStatus) where.paymentStatus = { [Op.in]: paymentStatus.split(',') }; if (startDate && endDate) { const end = new Date(endDate); end.setHours(23, 59, 59, 999); where.createdAt = { [Op.between]: [new Date(startDate), end] }; } const offset = (parseInt(page) - 1) * parseInt(limit); const { count, rows } = await Transaction.findAndCountAll({ where, include: [{ model: Customer, as: 'customer', attributes: ['name'] }, { model: User, as: 'user', attributes: ['name'] }], order: [['createdAt', 'DESC']], limit: parseInt(limit), offset: parseInt(offset), distinct: true }); res.json({ success: true, data: rows, pagination: { total: count, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(count / limit) } }); } catch (error) { next(error); } };
const getTransaction = async (req, res, next) => { try { const transaction = await Transaction.findByPk(req.params.id, { include: [{ model: Customer, as: 'customer' }, { model: User, as: 'user', attributes: ['name'] }, { model: TransactionItem, as: 'items', include: [{ model: Product, as: 'product' }] }] }); if (!transaction) return res.status(404).json({ message: 'Not found' }); res.json({ success: true, data: transaction }); } catch (error) { next(error); } };
const payDebt = async (req, res, next) => { try { const { id } = req.params; const { amount } = req.body; const trx = await Transaction.findByPk(id); if (!trx) return res.status(404).json({ message: 'Transaksi tidak ditemukan' }); const total = parseFloat(trx.totalAmount); const alreadyPaid = parseFloat(trx.amountReceived || 0); const newPayment = parseFloat(amount || 0); const remainingDebt = total - alreadyPaid; if (newPayment > (remainingDebt + 100)) return res.status(400).json({ success: false, message: `Pembayaran melebihi sisa tagihan! Sisa: ${remainingDebt}` }); const totalPaidNow = alreadyPaid + newPayment; let newStatus = 'partial'; if (totalPaidNow >= (total - 100)) newStatus = 'paid'; await trx.update({ amountReceived: totalPaidNow, paymentStatus: newStatus, notes: (trx.notes || '') + `\n[${new Date().toLocaleDateString('id-ID')}] Cicil: Rp${newPayment}` }); res.json({ success: true, message: newStatus === 'paid' ? 'Hutang LUNAS!' : 'Cicilan berhasil.', data: trx }); } catch (error) { next(error); } };
const updateTransactionStatus = async (req, res, next) => { try { const { status, paymentStatus } = req.body; const transaction = await Transaction.findByPk(req.params.id); if (!transaction) return res.status(404).json({ success: false, message: 'Not found' }); if (status) transaction.status = status; if (paymentStatus) transaction.paymentStatus = paymentStatus; await transaction.save(); res.json({ success: true, data: transaction }); } catch (error) { next(error); } };
const receiveOrder = async (req, res, next) => { const t = await sequelize.transaction(); try { const { id } = req.params; const user = req.user; const userId = user.id; let targetWarehouseId = user.warehouseId || 1; const trx = await Transaction.findByPk(id, { include: [{ model: TransactionItem, as: 'items' }], transaction: t }); if (!trx) { await t.rollback(); return res.status(404).json({ message: 'Transaksi tidak ditemukan' }); } if (trx.status === 'completed') { await t.rollback(); return res.status(400).json({ message: 'Barang sudah diterima sebelumnya' }); } const mutationLogs = []; let totalPurchaseValue = 0; for (const item of trx.items) { const product = await Product.findByPk(item.productId, { transaction: t }); let warehouseStock = await ProductStock.findOne({ where: { productId: item.productId, warehouseId: targetWarehouseId }, transaction: t }); if (!warehouseStock) warehouseStock = await ProductStock.create({ productId: item.productId, warehouseId: targetWarehouseId, stock: 0 }, { transaction: t }); if (product) { const qtyToAdd = item.quantity * (item.conversionFactor || 1); const oldStock = warehouseStock.stock; const newStock = oldStock + qtyToAdd; await warehouseStock.update({ stock: newStock }, { transaction: t }); await product.increment('stock', { by: qtyToAdd, transaction: t }); const itemTotal = parseFloat(item.price) * item.quantity; totalPurchaseValue += itemTotal; mutationLogs.push({ productId: product.id, warehouseId: targetWarehouseId, type: 'IN', qty: qtyToAdd, previousStock: oldStock, currentStock: newStock, description: `Terima PO ${trx.transactionNumber}`, atPrice: item.costPrice, userId: userId }); } } await trx.update({ status: 'completed' }, { transaction: t }); if (mutationLogs.length > 0) await StockMutation.bulkCreate(mutationLogs, { transaction: t }); if (totalPurchaseValue > 0) { try { await createPurchaseJournal(trx.id, trx.transactionNumber, totalPurchaseValue, userId, t); } catch (err) { console.error("Gagal jurnal:", err.message); } } await t.commit(); res.json({ success: true, message: 'Barang diterima & Jurnal Pembelian tercatat!' }); } catch (error) { await t.rollback(); next(error); } };

module.exports = { createTransaction, getTransactions, getTransaction, payDebt, updateTransactionStatus, receiveOrder };