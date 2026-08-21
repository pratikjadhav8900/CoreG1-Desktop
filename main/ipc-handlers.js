const { dialog, app } = require('electron');
const { query, queryOne, execute, transaction } = require('./database');
const Store = require('electron-store');
const fs = require('fs');
const path = require('path');
const { exportSalesExcel, exportGSTR1Excel, exportGSTR3BExcel, exportHSNSummaryExcel } = require('./excel-export');
const UpdateService = require('./update-service');

const store = new Store();

function getLocalDateString(d = new Date()) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function registerIpcHandlers(ipcMain, managers = {}) {
    const { backupManager, alertManager, licenseManager } = managers;
    // ============ Database Operations ============
    ipcMain.handle('db:query', async (event, sql, params) => {
        return query(sql, params);
    });

    ipcMain.handle('db:execute', async (event, sql, params) => {
        return execute(sql, params);
    });

    ipcMain.handle('db:transaction', async (event, queries) => {
        return transaction(() => {
            return queries.map(q => execute(q.sql, q.params));
        });
    });

    // ============ Products ============
    ipcMain.handle('products:getAll', async (event, filters = {}) => {
        let sql = 'SELECT * FROM products WHERE 1=1';
        const params = [];

        if (filters.search) {
            sql += ' AND (name LIKE ? OR code LIKE ? OR manufacturer LIKE ? OR category LIKE ?)';
            params.push(`%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`);
        }

        if (filters.category) {
            sql += ' AND category = ?';
            params.push(filters.category);
        }

        sql += ' ORDER BY name';
        return query(sql, params);
    });

    ipcMain.handle('products:getById', async (event, id) => {
        return queryOne('SELECT * FROM products WHERE id = ?', [id]);
    });

    ipcMain.handle('products:create', async (event, data) => {
        if (!data.hsn_code || !data.hsn_code.trim()) {
            throw new Error('HSN Code is required');
        }
        const result = execute(`
      INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level, barcode, hsn_code, uqc)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [data.code, data.name, data.category, data.manufacturer, data.unit, data.mrp, data.purchase_rate, data.sale_rate, data.gst_rate, data.reorder_level, data.barcode || null, data.hsn_code.trim(), data.uqc || 'NOS']);

        return { id: result.lastInsertRowid, ...data };
    });

    ipcMain.handle('products:update', async (event, id, data) => {
        if (!data.hsn_code || !data.hsn_code.trim()) {
            throw new Error('HSN Code is required');
        }
        execute(`
      UPDATE products 
      SET code = ?, name = ?, category = ?, manufacturer = ?, unit = ?, 
          mrp = ?, purchase_rate = ?, sale_rate = ?, gst_rate = ?, reorder_level = ?, barcode = ?, hsn_code = ?, uqc = ?
      WHERE id = ?
    `, [data.code, data.name, data.category, data.manufacturer, data.unit, data.mrp, data.purchase_rate, data.sale_rate, data.gst_rate, data.reorder_level, data.barcode || null, data.hsn_code.trim(), data.uqc || 'NOS', id]);

        return { id, ...data };
    });

    ipcMain.handle('products:delete', async (event, id) => {
        execute('DELETE FROM products WHERE id = ?', [id]);
        return { success: true };
    });

    ipcMain.handle('products:search', async (event, searchQuery) => {
        return query(`
      SELECT * FROM products 
      WHERE name LIKE ? OR code LIKE ? OR manufacturer LIKE ? OR category LIKE ?
      LIMIT 20
    `, [`%${searchQuery}%`, `%${searchQuery}%`, `%${searchQuery}%`, `%${searchQuery}%`]);
    });

    ipcMain.handle('products:getNextCode', async () => {
        const result = queryOne('SELECT code FROM products ORDER BY id DESC LIMIT 1');
        if (!result || !result.code) return '01';

        // Try to increment numeric code
        const currentCode = result.code;
        const match = currentCode.match(/\d+$/);
        if (match) {
            const number = parseInt(match[0]);
            const nextNumber = number + 1;
            return currentCode.replace(/\d+$/, String(nextNumber).padStart(match[0].length, '0'));
        }
        return currentCode + '-01';
    });

    ipcMain.handle('inventory:getNextBatch', async (event, productId) => {
        const result = queryOne('SELECT batch_no FROM inventory WHERE product_id = ? ORDER BY id DESC LIMIT 1', [productId]);
        if (!result || !result.batch_no) return '1';

        const currentBatch = result.batch_no;
        const match = currentBatch.match(/\d+$/);
        if (match) {
            const number = parseInt(match[0]);
            const nextNumber = number + 1;
            return currentBatch.replace(/\d+$/, String(nextNumber).padStart(match[0].length, '0'));
        }
        return currentBatch + '-1';
    });

    ipcMain.handle('products:getWithInventory', async (event, filters = {}) => {
        let sql = `
      SELECT p.*, 
             COALESCE(SUM(i.quantity), 0) as total_stock,
             GROUP_CONCAT(
               json_object(
                 'batch_no', i.batch_no,
                 'quantity', i.quantity,
                 'expiry_date', i.expiry_date
               )
             ) as batches
      FROM products p
      LEFT JOIN inventory i ON p.id = i.product_id
      WHERE 1=1
    `;
        const params = [];

        if (filters.search) {
            sql += ' AND (p.name LIKE ? OR p.code LIKE ? OR p.manufacturer LIKE ? OR p.category LIKE ?)';
            params.push(`%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`);
        }

        if (filters.category) {
            sql += ' AND p.category = ?';
            params.push(filters.category);
        }

        sql += ' GROUP BY p.id ORDER BY p.name LIMIT 20';

        const results = query(sql, params);

        // Parse batches JSON for each product
        return results.map(product => {
            if (product.batches) {
                try {
                    const batchesArray = JSON.parse('[' + product.batches + ']');
                    product.batches = batchesArray.filter(b => b.batch_no);
                } catch (e) {
                    product.batches = [];
                }
            } else {
                product.batches = [];
            }
            return product;
        });
    });

    // ============ Sales ============
    ipcMain.handle('sales:getAll', async (event, filters = {}) => {
        let sql = `
      SELECT s.*, c.name as customer_name,
      (SELECT COUNT(*) FROM payment_entries pe WHERE pe.sale_id = s.id AND pe.entry_type = 'CHEQUE') as has_cheque
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      WHERE 1=1
    `;
        const params = [];

        if (filters.startDate) {
            sql += ' AND s.sale_date >= ?';
            params.push(filters.startDate);
        }

        if (filters.endDate) {
            sql += ' AND s.sale_date <= ?';
            params.push(filters.endDate);
        }

        sql += ' ORDER BY s.sale_date DESC, s.id DESC';
        return query(sql, params);
    });

    ipcMain.handle('sales:getById', async (event, id) => {
        const sale = queryOne(`
            SELECT s.*, c.name as customer_name, c.phone as customer_phone, c.address as customer_address, c.gst_no as customer_gst, c.food_license_no as customer_food_license_no
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.id = ?
        `, [id]);
        if (sale) {
            sale.items = query(`
                SELECT si.*, p.name as product_name, p.code as product_code, p.unit as base_unit
                FROM sale_items si
                LEFT JOIN products p ON si.product_id = p.id
                WHERE si.sale_id = ?
                ORDER BY si.id ASC
            `, [id]);
        }
        return sale;
    });

    ipcMain.handle('sales:getCustomerHistory', async (event, customerId) => {
        if (!customerId) return [];

        // Fetch all sales for this customer (newest first)
        const sales = query(`
            SELECT s.id, s.sale_date, s.total_amount, s.tax_amount, s.net_amount, s.discount,
                   s.payment_status, s.payment_mode
            FROM sales s
            WHERE s.customer_id = ?
            ORDER BY s.sale_date DESC, s.id DESC
            LIMIT 20
        `, [customerId]);

        if (!sales || sales.length === 0) return [];

        // Fetch all sale_items for these sales in one query (avoids N+1)
        const saleIds = sales.map(s => s.id);
        const placeholders = saleIds.map(() => '?').join(',');
        const items = query(`
            SELECT si.sale_id, si.id, si.product_id, si.batch_no, si.quantity,
                   si.rate, si.discount, si.tax_rate, si.amount,
                   si.unit, si.conversion_factor,
                   p.name as product_name, p.unit as base_unit,
                   p.alternative_unit, p.conversion_factor as product_conversion_factor
            FROM sale_items si
            LEFT JOIN products p ON si.product_id = p.id
            WHERE si.sale_id IN (${placeholders})
            ORDER BY si.sale_id, si.id ASC
        `, saleIds);

        // Group items under their parent sale
        const itemsBySale = {};
        items.forEach(item => {
            if (!itemsBySale[item.sale_id]) itemsBySale[item.sale_id] = [];
            itemsBySale[item.sale_id].push(item);
        });

        // Attach items array to each sale — result is one object per invoice
        return sales.map(sale => ({
            ...sale,
            items: itemsBySale[sale.id] || []
        }));
    });
    ipcMain.handle('sales:create', async (event, data) => {
        return transaction(() => {
            // Determine payment tracking fields based on payment_type
            const paymentType = data.payment_type || 'CASH';
            const deliveryStatus = data.delivery_status || 'DELIVERED';
            const cashReceivedStatus = paymentType === 'CASH' ? 'RECEIVED' : 'PENDING';
            const cashReceivedDate = paymentType === 'CASH' ? data.sale_date : null;

            // If CREDIT sale, validate credit limit before writing sale
            if (paymentType === 'CREDIT' && data.customer_id) {
                const customer = queryOne('SELECT * FROM customers WHERE id = ?', [data.customer_id]);
                if (customer) {
                    const newBalance = (customer.current_balance || 0) + data.net_amount;
                    if (customer.credit_limit > 0 && newBalance > customer.credit_limit) {
                        throw new Error('Credit limit exceeded');
                    }
                }
            }

            // Insert sale
            const saleResult = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, 
                           payment_mode, payment_status, payment_type, delivery_status, cash_received_status, cash_received_date,
                           referred_by, referral_share)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [data.customer_id, data.sale_date, data.total_amount, data.discount, data.tax_amount,
            data.net_amount, data.payment_mode, data.payment_status, paymentType, deliveryStatus,
                cashReceivedStatus, cashReceivedDate, data.referred_by || null, data.referral_share || 0]);

            const saleId = saleResult.lastInsertRowid;

            // Insert sale items and update inventory
            data.items.forEach(item => {
                const conversionFactor = item.selected_unit === item.alternative_unit ? (item.conversion_factor || 1) : 1;
                const baseQuantity = item.quantity * conversionFactor;

                execute(`
          INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount, unit, conversion_factor)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [saleId, item.product_id, item.batch_no, item.quantity, item.rate, item.discount, item.tax_rate, item.amount, item.selected_unit || item.base_unit || 'PCS', conversionFactor]);

                // Update inventory — floor at 0 to prevent negatives
                execute(`
          UPDATE inventory 
          SET quantity = MAX(0, quantity - ?) 
          WHERE product_id = ? AND batch_no = ?
        `, [baseQuantity, item.product_id, item.batch_no]);
            });

            // Post to customer ledger and update current balance if CREDIT sale
            if (paymentType === 'CREDIT' && data.customer_id) {
                const customer = queryOne('SELECT * FROM customers WHERE id = ?', [data.customer_id]);
                if (customer) {
                    const newBalance = (customer.current_balance || 0) + data.net_amount;
                    execute('UPDATE customers SET current_balance = ? WHERE id = ?', [newBalance, data.customer_id]);

                    const companySettings = queryOne("SELECT value FROM settings WHERE key = 'invoice_prefix'");
                    const invoicePrefix = (companySettings && companySettings.value) || 'INV';
                    const invoiceNo = `${invoicePrefix}-${saleId.toString().padStart(6, '0')}`;

                    execute(`
                        INSERT INTO ledger (customer_id, transaction_date, transaction_type, reference_no, debit, credit, balance, remarks)
                        VALUES (?, ?, 'SALE', ?, ?, 0, ?, ?)
                    `, [data.customer_id, data.sale_date, invoiceNo, data.net_amount, newBalance, `Credit sale invoice ${invoiceNo}`]);
                }
            }

            return { id: saleId, ...data };
        });
    });

    ipcMain.handle('sales:update', async (event, id, data) => {
        return transaction(() => {
            const oldSale = queryOne('SELECT * FROM sales WHERE id = ?', [id]);
            if (!oldSale) {
                throw new Error('Sale not found');
            }

            const paymentType = data.payment_type || 'CASH';
            const deliveryStatus = data.delivery_status || 'DELIVERED';
            const cashReceivedStatus = paymentType === 'CASH' ? 'RECEIVED' : 'PENDING';
            const cashReceivedDate = paymentType === 'CASH' ? data.sale_date : null;

            // 1. Revert old inventory adjustments
            const oldItems = query('SELECT * FROM sale_items WHERE sale_id = ?', [id]);
            oldItems.forEach(item => {
                execute(`
          UPDATE inventory 
          SET quantity = quantity + ? 
          WHERE product_id = ? AND batch_no = ?
        `, [item.quantity, item.product_id, item.batch_no]);
            });

            // 2. Revert old customer credit/ledger if old sale was CREDIT
            if (oldSale.payment_type === 'CREDIT' && oldSale.customer_id) {
                const oldCustomer = queryOne('SELECT * FROM customers WHERE id = ?', [oldSale.customer_id]);
                if (oldCustomer) {
                    const revertedBalance = (oldCustomer.current_balance || 0) - oldSale.net_amount;
                    execute('UPDATE customers SET current_balance = ? WHERE id = ?', [revertedBalance, oldSale.customer_id]);
                }
                const companySettings = queryOne("SELECT value FROM settings WHERE key = 'invoice_prefix'");
                const invoicePrefix = (companySettings && companySettings.value) || 'INV';
                const oldInvoiceNo = `${invoicePrefix}-${oldSale.id.toString().padStart(6, '0')}`;
                execute('DELETE FROM ledger WHERE customer_id = ? AND reference_no = ?', [oldSale.customer_id, oldInvoiceNo]);
            }

            // 3. Validate credit limit for the new customer if CREDIT sale
            if (paymentType === 'CREDIT' && data.customer_id) {
                const customer = queryOne('SELECT * FROM customers WHERE id = ?', [data.customer_id]);
                if (customer) {
                    const newBalance = (customer.current_balance || 0) + data.net_amount;
                    if (customer.credit_limit > 0 && newBalance > customer.credit_limit) {
                        throw new Error('Credit limit exceeded');
                    }
                }
            }

            // 4. Update the sales record
            execute(`
        UPDATE sales
        SET customer_id = ?, sale_date = ?, total_amount = ?, discount = ?, tax_amount = ?, net_amount = ?,
            payment_mode = ?, payment_status = ?, payment_type = ?, delivery_status = ?, cash_received_status = ?, cash_received_date = ?,
            referred_by = ?, referral_share = ?
        WHERE id = ?
      `, [data.customer_id, data.sale_date, data.total_amount, data.discount, data.tax_amount, data.net_amount,
            data.payment_mode, data.payment_status, paymentType, deliveryStatus, cashReceivedStatus, cashReceivedDate,
            data.referred_by || null, data.referral_share || 0, id]);

            // 5. Delete old sale items
            execute('DELETE FROM sale_items WHERE sale_id = ?', [id]);

            // 6. Insert new sale items and apply new inventory deductions
            data.items.forEach(item => {
                const conversionFactor = item.selected_unit === item.alternative_unit ? (item.conversion_factor || 1) : 1;
                const baseQuantity = item.quantity * conversionFactor;

                execute(`
          INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount, unit, conversion_factor)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [id, item.product_id, item.batch_no, item.quantity, item.rate, item.discount, item.tax_rate, item.amount, item.selected_unit || item.base_unit || 'PCS', conversionFactor]);

                execute(`
          UPDATE inventory 
          SET quantity = MAX(0, quantity - ?) 
          WHERE product_id = ? AND batch_no = ?
        `, [baseQuantity, item.product_id, item.batch_no]);
            });

            // 7. Apply new customer ledger entries and balance updates if CREDIT
            if (paymentType === 'CREDIT' && data.customer_id) {
                const customer = queryOne('SELECT * FROM customers WHERE id = ?', [data.customer_id]);
                if (customer) {
                    const newBalance = (customer.current_balance || 0) + data.net_amount;
                    execute('UPDATE customers SET current_balance = ? WHERE id = ?', [newBalance, data.customer_id]);

                    const companySettings = queryOne("SELECT value FROM settings WHERE key = 'invoice_prefix'");
                    const invoicePrefix = (companySettings && companySettings.value) || 'INV';
                    const invoiceNo = `${invoicePrefix}-${id.toString().padStart(6, '0')}`;

                    execute(`
                        INSERT INTO ledger (customer_id, transaction_date, transaction_type, reference_no, debit, credit, balance, remarks)
                        VALUES (?, ?, 'SALE', ?, ?, 0, ?, ?)
                    `, [data.customer_id, data.sale_date, invoiceNo, data.net_amount, newBalance, `Credit sale invoice ${invoiceNo} (Updated)`]);
                }
            }

            return { id, ...data };
        });
    });

    ipcMain.handle('sales:updateStatus', async (event, id, status) => {
        return transaction(() => {
            execute('UPDATE sales SET payment_status = ? WHERE id = ?', [status, id]);
            return { id, status };
        });
    });

    ipcMain.handle('sales:updateDeliveryStatus', async (event, id, status) => {
        return transaction(() => {
            execute('UPDATE sales SET delivery_status = ? WHERE id = ?', [status, id]);
            return { id, status };
        });
    });

    ipcMain.handle('sales:updateCashReceivedStatus', async (event, id, status, date) => {
        return transaction(() => {
            execute('UPDATE sales SET cash_received_status = ?, cash_received_date = ? WHERE id = ?',
                [status, date, id]);
            return { id, status, date };
        });
    });

    ipcMain.handle('sales:getCreditSales', async (event, filters = {}) => {
        let sql = `
      SELECT s.*, c.name as customer_name,
      (SELECT COUNT(*) FROM payment_entries pe WHERE pe.sale_id = s.id AND pe.entry_type = 'CHEQUE') as has_cheque
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      WHERE s.payment_type = 'CREDIT' AND s.cash_received_status = 'PENDING'
    `;
        const params = [];

        if (filters.startDate) {
            sql += ' AND s.sale_date >= ?';
            params.push(filters.startDate);
        }

        if (filters.endDate) {
            sql += ' AND s.sale_date <= ?';
            params.push(filters.endDate);
        }

        if (filters.customerId) {
            sql += ' AND s.customer_id = ?';
            params.push(filters.customerId);
        }

        sql += ' ORDER BY s.sale_date DESC, s.id DESC';
        return query(sql, params);
    });

    ipcMain.handle('sales:getDailyCredit', async () => {
        const today = getLocalDateString();
        const result = queryOne(`
      SELECT COALESCE(SUM(net_amount), 0) as total
      FROM sales
      WHERE DATE(sale_date) = ? AND payment_type = 'CREDIT'
    `, [today]);
        return result.total;
    });

    // Payment Entries
    ipcMain.handle('sales:createPaymentEntry', async (event, data) => {
        return transaction(() => {
            // Get sale net amount and current paid total to check for overpayment
            const sale = queryOne('SELECT * FROM sales WHERE id = ?', [data.sale_id]);
            if (!sale) {
                throw new Error('Sale invoice not found');
            }

            const alreadyPaid = queryOne(`
        SELECT COALESCE(SUM(amount), 0) as total
        FROM payment_entries
        WHERE sale_id = ?
      `, [data.sale_id]);

            const outstanding = sale.net_amount - alreadyPaid.total;
            if (data.amount > outstanding) {
                throw new Error(`Payment amount (₹${data.amount}) exceeds outstanding invoice balance (₹${outstanding.toFixed(2)})`);
            }

            // Insert payment entry
            const result = execute(`
        INSERT INTO payment_entries (sale_id, entry_type, amount, entry_date, cheque_no, cheque_date, bank_name, remarks)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [data.sale_id, data.entry_type, data.amount, data.entry_date,
            data.cheque_no || null, data.cheque_date || null, data.bank_name || null, data.remarks || null]);

            // Get total paid amount for this sale (including the new entry)
            const totalPaid = queryOne(`
        SELECT COALESCE(SUM(amount), 0) as total
        FROM payment_entries
        WHERE sale_id = ?
      `, [data.sale_id]);

            // Update cash_received_status if fully paid
            if (totalPaid.total >= sale.net_amount) {
                execute(`
          UPDATE sales 
          SET cash_received_status = 'RECEIVED', cash_received_date = ?
          WHERE id = ?
        `, [data.entry_date, data.sale_id]);
            }

            // Post to customer ledger and update balance if CREDIT sale and customer exists
            if (sale && sale.customer_id) {
                const customer = queryOne('SELECT * FROM customers WHERE id = ?', [sale.customer_id]);
                if (customer) {
                    const newBalance = (customer.current_balance || 0) - data.amount;
                    execute('UPDATE customers SET current_balance = ? WHERE id = ?', [newBalance, sale.customer_id]);

                    const companySettings = queryOne("SELECT value FROM settings WHERE key = 'invoice_prefix'");
                    const invoicePrefix = (companySettings && companySettings.value) || 'INV';
                    const invoiceNo = `${invoicePrefix}-${sale.id.toString().padStart(6, '0')}`;
                    const referenceNo = `PAY-${invoiceNo}`;

                    execute(`
                        INSERT INTO ledger (customer_id, transaction_date, transaction_type, reference_no, debit, credit, balance, remarks)
                        VALUES (?, ?, 'PAYMENT', ?, 0, ?, ?, ?)
                    `, [sale.customer_id, data.entry_date, referenceNo, data.amount, newBalance, data.remarks || `Payment against invoice ${invoiceNo}`]);
                }
            }

            return { id: result.lastInsertRowid, ...data };
        });
    });

    ipcMain.handle('sales:getPaymentEntries', async (event, saleId) => {
        return query(`
      SELECT * FROM payment_entries 
      WHERE sale_id = ? 
      ORDER BY entry_date DESC, created_at DESC
    `, [saleId]);
    });

    ipcMain.handle('sales:delete', async (event, id) => {
        return transaction(() => {
            // Restore inventory for each sold item before deleting
            const items = query('SELECT * FROM sale_items WHERE sale_id = ?', [id]);
            items.forEach(item => {
                execute(`
          UPDATE inventory 
          SET quantity = quantity + ? 
          WHERE product_id = ? AND batch_no = ?
        `, [item.quantity, item.product_id, item.batch_no]);
            });

            // Revert customer balance & delete ledger entries if CREDIT sale
            const sale = queryOne('SELECT * FROM sales WHERE id = ?', [id]);
            if (sale && sale.payment_type === 'CREDIT' && sale.customer_id) {
                const customer = queryOne('SELECT * FROM customers WHERE id = ?', [sale.customer_id]);
                if (customer) {
                    const newBalance = (customer.current_balance || 0) - sale.net_amount;
                    execute('UPDATE customers SET current_balance = ? WHERE id = ?', [newBalance, sale.customer_id]);
                }
                const companySettings = queryOne("SELECT value FROM settings WHERE key = 'invoice_prefix'");
                const invoicePrefix = (companySettings && companySettings.value) || 'INV';
                const invoiceNo = `${invoicePrefix}-${sale.id.toString().padStart(6, '0')}`;
                // Delete related ledger entries for this invoice
                execute('DELETE FROM ledger WHERE customer_id = ? AND (reference_no = ? OR reference_no = ?)', [sale.customer_id, invoiceNo, `PAY-${invoiceNo}`]);
            }

            execute('DELETE FROM sale_items WHERE sale_id = ?', [id]);
            execute('DELETE FROM sales WHERE id = ?', [id]);
            return { success: true };
        });
    });

    // ============ Purchases ============
    ipcMain.handle('purchases:getAll', async (event, filters = {}) => {
        let sql = 'SELECT * FROM purchases WHERE 1=1';
        const params = [];

        if (filters.startDate) {
            sql += ' AND purchase_date >= ?';
            params.push(filters.startDate);
        }

        if (filters.endDate) {
            sql += ' AND purchase_date <= ?';
            params.push(filters.endDate);
        }

        sql += ' ORDER BY purchase_date DESC';
        return query(sql, params);
    });

    ipcMain.handle('purchases:create', async (event, data) => {
        try {
            return transaction(() => {
                console.log('Creating purchase with data:', JSON.stringify(data, null, 2));

                // Insert purchase
                const purchaseResult = execute(`
            INSERT INTO purchases (supplier_id, purchase_date, invoice_no, total_amount, discount, tax_amount, net_amount)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `, [data.supplier_id, data.purchase_date, data.invoice_no, data.total_amount, data.discount || 0, data.tax_amount || 0, data.net_amount]);

                const purchaseId = purchaseResult.lastInsertRowid;
                console.log('Purchase created with ID:', purchaseId);

                // Insert purchase items and update inventory
                data.items.forEach((item, index) => {
                    console.log(`Processing item ${index + 1}:`, item);

                    execute(`
              INSERT INTO purchase_items (purchase_id, product_id, batch_no, expiry_date, quantity, rate, margin_percent, sale_rate, discount, tax_rate, amount)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [purchaseId, item.product_id, item.batch_no, item.expiry_date || null, item.quantity, item.rate, item.margin_percent || 0, item.sale_rate || 0, item.discount || 0, item.tax_rate || 0, item.amount]);

                    // Update product table with latest rate and sale_rate
                    if (item.sale_rate) {
                        execute(`
                            UPDATE products 
                            SET purchase_rate = ?, sale_rate = ? 
                            WHERE id = ?
                        `, [item.rate, item.sale_rate, item.product_id]);
                    }

                    // Update or insert inventory
                    const existing = queryOne('SELECT * FROM inventory WHERE product_id = ? AND batch_no = ?', [item.product_id, item.batch_no]);
                    console.log('Existing inventory for product', item.product_id, 'batch', item.batch_no, ':', existing);

                    if (existing) {
                        console.log(`Updating inventory: adding ${item.quantity} to existing ${existing.quantity}`);
                        execute(`
                UPDATE inventory 
                SET quantity = quantity + ?, expiry_date = ?
                WHERE product_id = ? AND batch_no = ?
              `, [item.quantity, item.expiry_date || null, item.product_id, item.batch_no]);

                        // Verify the update
                        const updated = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [item.product_id, item.batch_no]);
                        console.log('Updated inventory quantity:', updated?.quantity);
                    } else {
                        console.log(`Creating new inventory entry with quantity ${item.quantity}`);
                        execute(`
                INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
                VALUES (?, ?, ?, ?)
              `, [item.product_id, item.batch_no, item.expiry_date || null, item.quantity]);
                    }
                });

                console.log('Purchase creation completed successfully');
                return { id: purchaseId, ...data };
            });
        } catch (error) {
            console.error('Purchase creation error:', error);
            const msg = (error && error.message) ? error.message : String(error);
            if (msg.includes('UNIQUE constraint failed: purchases.invoice_no')) {
                throw new Error(`Invoice number "${data.invoice_no}" already exists.`);
            }
            throw error;
        }
    });

    ipcMain.handle('purchases:getById', async (event, id) => {
        const purchase = queryOne(`
            SELECT p.*, s.name as supplier_name, s.phone as supplier_phone
            FROM purchases p
            LEFT JOIN suppliers s ON p.supplier_id = s.id
            WHERE p.id = ?
        `, [id]);

        if (purchase) {
            purchase.items = query(`
                SELECT pi.*, p.name as product_name, p.code as product_code
                FROM purchase_items pi
                LEFT JOIN products p ON pi.product_id = p.id
                WHERE pi.purchase_id = ?
            `, [id]);
        }
        return purchase;
    });

    ipcMain.handle('purchases:update', async (event, id, data) => {
        return transaction(() => {
            // 1. Revert inventory changes from old items
            const oldItems = query('SELECT * FROM purchase_items WHERE purchase_id = ?', [id]);
            oldItems.forEach(item => {
                execute(`
                    UPDATE inventory 
                    SET quantity = MAX(0, quantity - ?) 
                    WHERE product_id = ? AND batch_no = ?
                `, [item.quantity, item.product_id, item.batch_no]);
            });

            // 2. Delete old items
            execute('DELETE FROM purchase_items WHERE purchase_id = ?', [id]);

            // 3. Update purchase details
            execute(`
                UPDATE purchases 
                SET supplier_id = ?, purchase_date = ?, invoice_no = ?, 
                    total_amount = ?, discount = ?, tax_amount = ?, net_amount = ?
                WHERE id = ?
            `, [data.supplier_id, data.purchase_date, data.invoice_no,
            data.total_amount, data.discount || 0, data.tax_amount || 0, data.net_amount, id]);

            // 4. Insert new items and update inventory
            data.items.forEach(item => {
                execute(`
                    INSERT INTO purchase_items (purchase_id, product_id, batch_no, expiry_date, quantity, rate, margin_percent, sale_rate, discount, tax_rate, amount)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [id, item.product_id, item.batch_no, item.expiry_date || null, item.quantity, item.rate, item.margin_percent || 0, item.sale_rate || 0, item.discount || 0, item.tax_rate || 0, item.amount]);

                // Update product table with latest rate and sale_rate
                if (item.sale_rate) {
                    execute(`
                        UPDATE products 
                        SET purchase_rate = ?, sale_rate = ? 
                        WHERE id = ?
                    `, [item.rate, item.sale_rate, item.product_id]);
                }

                // Update or insert inventory
                const existing = queryOne('SELECT * FROM inventory WHERE product_id = ? AND batch_no = ?', [item.product_id, item.batch_no]);

                if (existing) {
                    execute(`
                        UPDATE inventory 
                        SET quantity = quantity + ?, expiry_date = ?
                        WHERE product_id = ? AND batch_no = ?
                    `, [item.quantity, item.expiry_date || null, item.product_id, item.batch_no]);
                } else {
                    execute(`
                        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
                        VALUES (?, ?, ?, ?)
                    `, [item.product_id, item.batch_no, item.expiry_date || null, item.quantity]);
                }
            });

            return { id, ...data };
        });
    });

    ipcMain.handle('purchases:delete', async (event, id) => {
        return transaction(() => {
            // Revert inventory changes before deleting
            const items = query('SELECT * FROM purchase_items WHERE purchase_id = ?', [id]);
            items.forEach(item => {
                execute(`
          UPDATE inventory 
          SET quantity = MAX(0, quantity - ?) 
          WHERE product_id = ? AND batch_no = ?
        `, [item.quantity, item.product_id, item.batch_no]);
            });

            execute('DELETE FROM purchase_items WHERE purchase_id = ?', [id]);
            execute('DELETE FROM purchases WHERE id = ?', [id]);
            return { success: true };
        });
    });

    ipcMain.handle('purchases:updateStatus', async (event, { id, status }) => {
        return transaction(() => {
            execute('UPDATE purchases SET payment_status = ? WHERE id = ?', [status, id]);
            return { id, status };
        });
    });

    ipcMain.handle('purchases:downloadPDF', async (event, purchaseId) => {
        try {
            const purchase = queryOne(`
                SELECT p.*, s.name as supplier_name, s.phone as supplier_phone, s.address as supplier_address, s.gst_no as supplier_gst
                FROM purchases p LEFT JOIN suppliers s ON p.supplier_id = s.id
                WHERE p.id = ?
            `, [purchaseId]);
            if (!purchase) throw new Error('Purchase order not found');

            const items = query(`
                SELECT pi.*, prod.name as product_name
                FROM purchase_items pi
                JOIN products prod ON pi.product_id = prod.id
                WHERE pi.purchase_id = ?
            `, [purchaseId]);

            let supplier = { name: 'Generic Supplier', phone: '', address: '', gst_no: '' };
            if (purchase.supplier_id) {
                const s = queryOne('SELECT * FROM suppliers WHERE id = ?', [purchase.supplier_id]);
                if (s) supplier = s;
            }

            const settings = store.store;

            // Load HTML template
            const templatePath = path.join(__dirname, 'invoice.html');
            let html = fs.readFileSync(templatePath, 'utf8');

            // Replace company placeholders
            html = html.replace('{{COMPANY_NAME}}', settings.company_name || 'CoreG1 Store');
            const companyContactParts = [
                settings.company_address,
                settings.company_phone ? `Phone: ${settings.company_phone}` : '',
                settings.company_email ? `Email: ${settings.company_email}` : '',
                settings.company_gst ? `GSTIN: ${settings.company_gst}` : ''
            ].filter(Boolean);
            const companyContactSpans = companyContactParts.length > 0
                ? companyContactParts.map(p => `<span>${p}</span>`).join('')
                : '<span>Address not set</span>';
            html = html.replace('{{COMPANY_CONTACT_SPANS}}', companyContactSpans);

            const licenseLine = settings.drug_license ? `<div class="license">License: ${settings.drug_license}</div>` : '';
            html = html.replace('{{COMPANY_LICENSE_LINE}}', licenseLine);

            // Change Title from INVOICE to PURCHASE ORDER
            html = html.replace('<div class="title-badge">INVOICE</div>', '<div class="title-badge">PURCHASE ORDER</div>');
            html = html.replace('<h3>Bill To</h3>', '<h3>Supplier Details</h3>');

            html = html.replace('{{INVOICE_NO}}', purchase.invoice_no);
            html = html.replace('{{DATE}}', new Date(purchase.purchase_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }));

            html = html.replace('{{CUSTOMER_NAME}}', supplier.name);
            const supplierPhoneLine = supplier.phone ? `<p><strong>Phone:</strong> ${supplier.phone}</p>` : '';
            html = html.replace('{{CUSTOMER_PHONE_LINE}}', supplierPhoneLine);

            const supplierAddressLine = supplier.address ? `<p><strong>Address:</strong> ${supplier.address}</p>` : '';
            html = html.replace('{{CUSTOMER_ADDRESS_LINE}}', supplierAddressLine);

            const supplierGstLine = supplier.gst_no ? `<p><strong>GSTIN:</strong> ${supplier.gst_no}</p>` : '';
            html = html.replace('{{CUSTOMER_GST_LINE}}', supplierGstLine);

            // CGST/SGST split (intra-state: 50/50 of tax_amount — consistent with all reports/billing UI)
            const purCgst = (purchase.tax_amount || 0) / 2;
            const purSgst = (purchase.tax_amount || 0) / 2;
            const purCgstRow = purchase.tax_amount > 0 ? `<div class="totals-row gst-line"><span>CGST</span><span>+&#8377;${purCgst.toFixed(2)}</span></div>` : '';
            const purSgstRow = purchase.tax_amount > 0 ? `<div class="totals-row gst-line"><span>SGST</span><span>+&#8377;${purSgst.toFixed(2)}</span></div>` : '';
            html = html.replace('{{CGST_ROW}}', purCgstRow);
            html = html.replace('{{SGST_ROW}}', purSgstRow);

            // Generate rows
            const rows = items.map(item => {
                const expiryDate = item.expiry_date ? new Date(item.expiry_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }) : '-';
                return `
                    <tr>
                        <td><div class="item-name">${item.product_name}</div></td>
                        <td><span class="batch-info">${item.batch_no || '-'}</span></td>
                        <td><span class="expiry-date">${expiryDate}</span></td>
                        <td class="text-right">${item.quantity}</td>
                        <td class="text-right">₹${item.rate.toFixed(2)}</td>
                        <td class="text-right">${item.discount || 0}%</td>
                        <td class="text-right">${item.tax_rate || 0}%</td>
                        <td class="text-right"><strong>₹${item.amount.toFixed(2)}</strong></td>
                    </tr>
                `;
            }).join('');
            html = html.replace('{{ITEMS_TABLE_ROWS}}', rows);

            html = html.replace('{{SUBTOTAL}}', purchase.total_amount.toFixed(2));
            html = html.replace('{{DISCOUNT}}', purchase.discount.toFixed(2));
            html = html.replace('{{TAX}}', purchase.tax_amount.toFixed(2));
            html = html.replace('{{NET_AMOUNT}}', purchase.net_amount.toFixed(2));

            // Ask user where to save
            const { dialog, BrowserWindow } = require('electron');
            const defaultFilename = `PurchaseOrder-${purchase.invoice_no}-${supplier.name.replace(/[^a-z0-9]/gi, '_')}.pdf`;

            const { canceled, filePath } = await dialog.showSaveDialog({
                title: 'Save Purchase Order PDF',
                defaultPath: defaultFilename,
                filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
            });

            if (canceled || !filePath) return { success: false, message: 'Cancelled' };

            // Create hidden window to render HTML and export PDF
            const pdfWindow = new BrowserWindow({
                show: false,
                webPreferences: { nodeIntegration: false, contextIsolation: true }
            });

            const base64Html = Buffer.from(html).toString('base64');
            await pdfWindow.loadURL(`data:text/html;base64,${base64Html}`);
            await new Promise(resolve => setTimeout(resolve, 600));

            const pdfData = await pdfWindow.webContents.printToPDF({
                printBackground: true,
                pageSize: 'A4',
                margins: { marginType: 'minimum' }
            });

            pdfWindow.destroy();
            fs.writeFileSync(filePath, pdfData);

            return { success: true, filePath };
        } catch (error) {
            console.error('Purchase PDF download failed:', error);
            throw error;
        }
    });


    // ============ Suppliers ============
    ipcMain.handle('suppliers:getAll', async (event, filters = {}) => {
        let sql = 'SELECT * FROM suppliers WHERE 1=1';
        const params = [];

        if (filters.search) {
            sql += ' AND (name LIKE ? OR phone LIKE ?)';
            params.push(`%${filters.search}%`, `%${filters.search}%`);
        }

        sql += ' ORDER BY name';
        return query(sql, params);
    });

    ipcMain.handle('suppliers:getById', async (event, id) => {
        return queryOne('SELECT * FROM suppliers WHERE id = ?', [id]);
    });

    ipcMain.handle('suppliers:create', async (event, data) => {
        let nextId = 1;
        const lastSupplier = queryOne("SELECT code FROM suppliers WHERE code LIKE 'SUPP%' ORDER BY id DESC LIMIT 1");
        if (lastSupplier && lastSupplier.code) {
            const match = lastSupplier.code.match(/\d+$/);
            if (match) {
                nextId = parseInt(match[0]) + 1;
            }
        } else {
            const lastSuppById = queryOne('SELECT MAX(id) as maxId FROM suppliers');
            nextId = (lastSuppById?.maxId || 0) + 1;
        }

        let code;
        let exists = true;
        while (exists) {
            code = `SUPP${nextId.toString().padStart(4, '0')}`;
            const check = queryOne('SELECT id FROM suppliers WHERE code = ?', [code]);
            if (!check) {
                exists = false;
            } else {
                nextId++;
            }
        }

        const result = execute(`
      INSERT INTO suppliers (code, name, phone, email, address, gst_no, opening_balance)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [code, data.name, data.phone, data.email, data.address, data.gst_no, data.opening_balance]);

        return { id: result.lastInsertRowid, code, ...data };
    });

    ipcMain.handle('suppliers:update', async (event, id, data) => {
        execute(`
      UPDATE suppliers 
      SET name = ?, phone = ?, email = ?, address = ?, gst_no = ?
      WHERE id = ?
    `, [data.name, data.phone, data.email, data.address, data.gst_no, id]);

        return { id, ...data };
    });

    ipcMain.handle('suppliers:delete', async (event, id) => {
        execute('DELETE FROM suppliers WHERE id = ?', [id]);
        return { success: true };
    });

    ipcMain.handle('suppliers:createInline', async (event, data) => {
        let nextId = 1;
        const lastSupplier = queryOne("SELECT code FROM suppliers WHERE code LIKE 'SUPP%' ORDER BY id DESC LIMIT 1");
        if (lastSupplier && lastSupplier.code) {
            const match = lastSupplier.code.match(/\d+$/);
            if (match) {
                nextId = parseInt(match[0]) + 1;
            }
        } else {
            const lastSuppById = queryOne('SELECT MAX(id) as maxId FROM suppliers');
            nextId = (lastSuppById?.maxId || 0) + 1;
        }

        let code;
        let exists = true;
        while (exists) {
            code = `SUPP${nextId.toString().padStart(4, '0')}`;
            const check = queryOne('SELECT id FROM suppliers WHERE code = ?', [code]);
            if (!check) {
                exists = false;
            } else {
                nextId++;
            }
        }

        const result = execute(`
      INSERT INTO suppliers (code, name, phone, address, gst_no)
      VALUES (?, ?, ?, ?, ?)
    `, [code, data.name, data.phone || null, data.address || null, data.gst_no || null]);

        return { id: result.lastInsertRowid, code, ...data };
    });

    // ============ Customers ============
    ipcMain.handle('customers:getAll', async (event, filters = {}) => {
        let sql = 'SELECT * FROM customers WHERE is_active = 1';
        const params = [];

        if (filters.search) {
            sql += ' AND (name LIKE ? OR phone LIKE ? OR gst_no LIKE ? OR food_license_no LIKE ?)';
            params.push(`%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`);
        }

        sql += ' ORDER BY name';
        return query(sql, params);
    });

    ipcMain.handle('customers:getById', async (event, id) => {
        return queryOne('SELECT * FROM customers WHERE id = ?', [id]);
    });

    ipcMain.handle('customers:create', async (event, data) => {
        const result = execute(`
      INSERT INTO customers (name, phone, email, address, city, gst_no, food_license_no, credit_limit, opening_balance)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [data.name, data.phone, data.email, data.address, data.city, data.gst_no, data.food_license_no || null, data.credit_limit, data.opening_balance]);

        return { id: result.lastInsertRowid, ...data };
    });

    ipcMain.handle('customers:update', async (event, id, data) => {
        execute(`
      UPDATE customers 
      SET name = ?, phone = ?, email = ?, address = ?, city = ?, gst_no = ?, food_license_no = ?, credit_limit = ?
      WHERE id = ?
    `, [data.name, data.phone, data.email, data.address, data.city, data.gst_no, data.food_license_no || null, data.credit_limit, id]);

        return { id, ...data };
    });

    ipcMain.handle('customers:delete', async (event, id) => {
        // Soft delete to preserve history
        execute('UPDATE customers SET is_active = 0 WHERE id = ?', [id]);
        return { success: true };
    });

    ipcMain.handle('customers:getLedger', async (event, id) => {
        return query(`
      SELECT * FROM ledger 
      WHERE customer_id = ? 
      ORDER BY transaction_date DESC
    `, [id]);
    });

    ipcMain.handle('customers:createInline', async (event, data) => {
        // Collision-safe CUST code generation (mirrors suppliers:createInline)
        let nextId = 1;
        const lastCustomer = queryOne("SELECT code FROM customers WHERE code LIKE 'CUST%' ORDER BY id DESC LIMIT 1");
        if (lastCustomer && lastCustomer.code) {
            const match = lastCustomer.code.match(/\d+$/);
            if (match) {
                nextId = parseInt(match[0]) + 1;
            }
        } else {
            const lastCustById = queryOne('SELECT MAX(id) as maxId FROM customers');
            nextId = (lastCustById?.maxId || 0) + 1;
        }

        let code;
        let exists = true;
        while (exists) {
            code = `CUST${nextId.toString().padStart(4, '0')}`;
            const check = queryOne('SELECT id FROM customers WHERE code = ?', [code]);
            if (!check) {
                exists = false;
            } else {
                nextId++;
            }
        }

        const result = execute(`
      INSERT INTO customers (code, name, phone, address, gst_no, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `, [code, data.name, data.phone || null, data.address || null, data.gst_no || null]);

        const newId = result.lastInsertRowid;
        // Return the full customer row so frontend can directly use it
        return queryOne('SELECT * FROM customers WHERE id = ?', [newId]);
    });

    ipcMain.handle('customers:downloadLedgerPDF', async (event, customerId) => {
        try {
            const customer = queryOne('SELECT * FROM customers WHERE id = ?', [customerId]);
            if (!customer) throw new Error('Customer not found');

            const ledger = query(`
                SELECT * FROM ledger 
                WHERE customer_id = ? 
                ORDER BY transaction_date DESC
            `, [customerId]);

            const settings = store.store;

            // Shared CoreG1 document styles
            const { COREDOC_STYLES } = require('./doc-styles');

            const rows = ledger.map(row => `
                <tr>
                    <td>${row.transaction_date}</td>
                    <td><span class="status-badge">${row.transaction_type}</span></td>
                    <td>${row.reference_no || '-'}</td>
                    <td class="text-right status-debit">&#8377;${(row.debit || 0).toFixed(2)}</td>
                    <td class="text-right status-credit">&#8377;${(row.credit || 0).toFixed(2)}</td>
                    <td class="text-right text-bold">&#8377;${(row.balance || 0).toFixed(2)}</td>
                </tr>
            `).join('');

            const contactParts = [
                settings.company_address,
                settings.company_phone ? `Phone: ${settings.company_phone}` : '',
                settings.company_email ? `Email: ${settings.company_email}` : '',
                settings.company_gst ? `GSTIN: ${settings.company_gst}` : ''
            ].filter(Boolean);
            const contactRow = contactParts.length > 0
                ? `<div class="doc-company-contact">${contactParts.map(p => `<span>${p}</span>`).join('')}</div>`
                : '';
            const companyBlock = `
                <h1>${settings.company_name || 'CoreG1 Store'}</h1>
                ${contactRow}
            `;
            const metaBlock = `
                <p><strong>Customer:</strong> ${customer.name}</p>
                ${customer.phone ? `<p><strong>Phone:</strong> ${customer.phone}</p>` : ''}
                <p><strong>Current Balance:</strong> &#8377;${(customer.current_balance || 0).toFixed(2)}</p>
            `;
            const ledgerContent = `
                <table>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Type</th>
                            <th>Ref No</th>
                            <th class="text-right">Debit</th>
                            <th class="text-right">Credit</th>
                            <th class="text-right">Balance</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows.length > 0 ? rows : '<tr><td colspan="6" class="doc-no-data">No ledger transactions found.</td></tr>'}
                    </tbody>
                </table>
            `;
            const { buildDocumentHtml } = require('./doc-styles');
            const html = buildDocumentHtml({
                title: 'CUSTOMER LEDGER',
                companyBlock,
                metaBlock,
                content: ledgerContent,
                footerText: `Generated by CoreG1 Management System | Licensed to ${settings.company_name || 'CoreG1 Store'}`
            });

            // Ask user where to save
            const { dialog, BrowserWindow } = require('electron');
            const defaultFilename = `Ledger-${customer.name.replace(/[^a-z0-9]/gi, '_')}.pdf`;

            const { canceled, filePath } = await dialog.showSaveDialog({
                title: 'Save Customer Ledger PDF',
                defaultPath: defaultFilename,
                filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
            });

            if (canceled || !filePath) return { success: false, message: 'Cancelled' };

            // Create hidden window to render HTML and export PDF
            const pdfWindow = new BrowserWindow({
                show: false,
                webPreferences: { nodeIntegration: false, contextIsolation: true }
            });

            const base64Html = Buffer.from(html).toString('base64');
            await pdfWindow.loadURL(`data:text/html;base64,${base64Html}`);
            await new Promise(resolve => setTimeout(resolve, 600));

            const pdfData = await pdfWindow.webContents.printToPDF({
                printBackground: true,
                pageSize: 'A4',
                margins: { marginType: 'minimum' }
            });

            pdfWindow.destroy();
            fs.writeFileSync(filePath, pdfData);

            return { success: true, filePath };
        } catch (error) {
            console.error('Customer ledger PDF download failed:', error);
            throw error;
        }
    });


    // ============ Inventory ============
    ipcMain.handle('inventory:getAll', async (event, filters = {}) => {
        let sql = `
      SELECT i.*, p.name as product_name, p.code as product_code
      FROM inventory i
      JOIN products p ON i.product_id = p.id
      WHERE 1=1
    `;
        const params = [];

        if (filters.productId) {
            sql += ' AND i.product_id = ?';
            params.push(filters.productId);
        }

        sql += ' ORDER BY p.name, i.batch_no';
        return query(sql, params);
    });

    ipcMain.handle('inventory:getByProduct', async (event, productId) => {
        return query('SELECT * FROM inventory WHERE product_id = ? ORDER BY expiry_date ASC', [productId]);
    });

    ipcMain.handle('inventory:adjust', async (event, data) => {
        return transaction(() => {
            const { product_id, batch_no, quantity, reason } = data;
            // Get current quantity
            const existing = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [product_id, batch_no]);
            if (!existing) throw new Error('Batch not found');

            const newQty = quantity; // We assume the data.quantity is the NEW total quantity
            execute('UPDATE inventory SET quantity = ? WHERE product_id = ? AND batch_no = ?', [newQty, product_id, batch_no]);

            // Log adjustment somewhere if needed, for now just update
            return { success: true, newQuantity: newQty };
        });
    });

    ipcMain.handle('inventory:getLowStock', async () => {
        // This query now returns individual batches for products whose total stock is below reorder level
        return query(`
            SELECT 
                i.*, 
                p.name as product_name, 
                p.code as product_code, 
                p.reorder_level,
                (SELECT SUM(quantity) FROM inventory WHERE product_id = p.id) as total_product_stock
            FROM inventory i
            JOIN products p ON i.product_id = p.id
            WHERE p.id IN (
                SELECT p_sub.id
                FROM products p_sub
                LEFT JOIN inventory i_sub ON p_sub.id = i_sub.product_id
                GROUP BY p_sub.id
                HAVING COALESCE(SUM(i_sub.quantity), 0) < COALESCE(p_sub.reorder_level, 10)
            )
            ORDER BY p.name ASC, i.expiry_date ASC
        `);
    });

    ipcMain.handle('inventory:getExpiring', async (event, days = 30) => {
        return query(`
      SELECT i.*, p.name as product_name, p.code as product_code
      FROM inventory i
      JOIN products p ON i.product_id = p.id
      WHERE i.expiry_date <= date('now', '+' || ? || ' days')
      AND i.quantity > 0
      ORDER BY i.expiry_date
    `, [days]);
    });

    // ============ Reports ============
    ipcMain.handle('reports:sales', async (event, filters) => {
        // Get sales with customer information
        let sql = `
            SELECT s.*, c.name as customer_name, c.phone as customer_phone, c.gst_no as customer_gst
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.sale_date BETWEEN ? AND ?
            ORDER BY s.sale_date DESC
        `;
        const sales = query(sql, [filters.startDate, filters.endDate]);

        // For each sale, get detailed items with product information
        sales.forEach(sale => {
            sale.items = query(`
                SELECT si.*, p.name as product_name, p.code as product_code, p.unit
                FROM sale_items si
                LEFT JOIN products p ON si.product_id = p.id
                WHERE si.sale_id = ?
                ORDER BY si.id
            `, [sale.id]);

            // Calculate tax breakdown (CGST/SGST - assuming intra-state)
            sale.cgst = sale.tax_amount ? sale.tax_amount / 2 : 0;
            sale.sgst = sale.tax_amount ? sale.tax_amount / 2 : 0;
            sale.igst = 0; // For future inter-state support
        });

        // Calculate summary statistics
        const summary = {
            totalInvoices: sales.length,
            totalSales: sales.reduce((sum, s) => sum + (s.net_amount || 0), 0),
            totalTax: sales.reduce((sum, s) => sum + (s.tax_amount || 0), 0),
            totalDiscount: sales.reduce((sum, s) => sum + (s.discount || 0), 0),
            totalAmount: sales.reduce((sum, s) => sum + (s.total_amount || 0), 0),
            averageInvoiceValue: sales.length > 0 ? sales.reduce((sum, s) => sum + (s.net_amount || 0), 0) / sales.length : 0,

            // Payment mode breakdown
            paymentModes: {
                CASH: { count: 0, amount: 0 },
                CARD: { count: 0, amount: 0 },
                UPI: { count: 0, amount: 0 },
                CREDIT: { count: 0, amount: 0 }
            },

            // Payment status breakdown
            paymentStatus: {
                PAID: { count: 0, amount: 0 },
                PENDING: { count: 0, amount: 0 }
            }
        };

        // Calculate payment breakdowns
        sales.forEach(sale => {
            const mode = sale.payment_mode || 'CASH';
            const status = sale.payment_status || 'PAID';

            if (summary.paymentModes[mode]) {
                summary.paymentModes[mode].count++;
                summary.paymentModes[mode].amount += sale.net_amount || 0;
            }

            if (summary.paymentStatus[status]) {
                summary.paymentStatus[status].count++;
                summary.paymentStatus[status].amount += sale.net_amount || 0;
            }
        });

        return { sales, summary, period: filters };
    });

    ipcMain.handle('reports:purchases', async (event, filters) => {
        const data = query(`
            SELECT p.*, s.name as supplier_name,
            (SELECT COUNT(*) FROM purchase_items pi WHERE pi.purchase_id = p.id) as item_count
            FROM purchases p
            LEFT JOIN suppliers s ON p.supplier_id = s.id
            WHERE p.purchase_date BETWEEN ? AND ?
            ORDER BY p.purchase_date DESC
        `, [filters.startDate, filters.endDate]);
        return { purchases: data, period: filters };
    });

    ipcMain.handle('reports:inventory', async () => {
        return query(`
            SELECT i.*, p.name as product_name, p.code as product_code, p.mrp, p.sale_rate
            FROM inventory i
            JOIN products p ON i.product_id = p.id
            ORDER BY p.name ASC
        `);
    });

    ipcMain.handle('reports:gst', async (event, filters) => {
        // Legacy GST report - kept for backward compatibility
        // Use reports:gstr1, reports:gstr3b, or reports:hsnSummary for detailed reports
        let sql = `
            SELECT si.tax_rate, 
            SUM(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate))) as taxable_amount,
            SUM(si.amount * si.tax_rate / (100 + si.tax_rate)) as tax_total,
            COUNT(DISTINCT s.id) as invoice_count
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            WHERE s.sale_date BETWEEN ? AND ?
            GROUP BY si.tax_rate
            ORDER BY si.tax_rate
        `;
        const data = query(sql, [filters.startDate, filters.endDate]);
        return { summary: data, period: filters };
    });

    // GSTR-1: Outward Supplies Report (Official Indian GST Format)
    ipcMain.handle('reports:gstr1', async (event, filters) => {
        const { startDate, endDate } = filters;

        // TABLE 4 - B2B Supplies (to registered persons with GSTIN)
        // Table 4A: Regular supplies (not reverse charge, not e-commerce)
        const table4A = query(`
            SELECT 
                s.id as invoice_no,
                s.sale_date as invoice_date,
                c.name as customer_name,
                c.gst_no as recipient_gstin,
                c.state as place_of_supply,
                'N' as reverse_charge,
                'Regular' as invoice_type,
                s.net_amount as invoice_value,
                si.tax_rate,
                SUM(ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2)) as taxable_value,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as cgst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as sgst,
                0 as igst,
                0 as cess
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            JOIN sale_items si ON s.id = si.sale_id
            WHERE s.sale_date BETWEEN ? AND ?
            AND c.gst_no IS NOT NULL AND c.gst_no != ''
            GROUP BY s.id, si.tax_rate
            ORDER BY s.sale_date, s.id
        `, [startDate, endDate]);

        // TABLE 5 - B2C Large (Invoice value > ₹2.5 lakh, unregistered persons, inter-state)
        const table5 = query(`
            SELECT 
                s.id as invoice_no,
                s.sale_date as invoice_date,
                COALESCE(c.state, 'Unknown') as place_of_supply,
                s.net_amount as invoice_value,
                si.tax_rate,
                SUM(ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2)) as taxable_value,
                0 as igst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as cgst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as sgst,
                0 as cess
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            JOIN sale_items si ON s.id = si.sale_id
            WHERE s.sale_date BETWEEN ? AND ?
            AND (c.gst_no IS NULL OR c.gst_no = '')
            AND s.net_amount > 250000
            GROUP BY s.id, si.tax_rate
            ORDER BY s.sale_date, s.id
        `, [startDate, endDate]);

        // TABLE 7 - B2C Others (Invoice value ≤ ₹2.5 lakh, consolidated by rate and state)
        const table7 = query(`
            SELECT 
                COALESCE(c.state, 'Unknown') as place_of_supply,
                si.tax_rate,
                'E' as supply_type,
                COUNT(DISTINCT s.id) as invoice_count,
                SUM(ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2)) as taxable_value,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as cgst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as sgst,
                0 as cess
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.sale_date BETWEEN ? AND ?
            AND (c.gst_no IS NULL OR c.gst_no = '')
            AND s.net_amount <= 250000
            GROUP BY c.state, si.tax_rate
            ORDER BY c.state, si.tax_rate
        `, [startDate, endDate]);

        // TABLE 12 - HSN Summary (Separate B2B and B2C as per May 2025 update)
        // Table 12A - B2B HSN Summary
        const table12A = query(`
            SELECT 
                COALESCE(p.hsn_code, 'NOT_SPECIFIED') as hsn_code,
                p.name as description,
                COALESCE(p.uqc, 'OTH') as uqc,
                SUM(si.quantity) as total_quantity,
                SUM(si.amount) as total_value,
                SUM(ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2)) as taxable_value,
                si.tax_rate,
                0 as igst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as cgst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as sgst,
                0 as cess
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            JOIN products p ON si.product_id = p.id
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.sale_date BETWEEN ? AND ?
            AND c.gst_no IS NOT NULL AND c.gst_no != ''
            GROUP BY p.hsn_code, p.uqc, si.tax_rate
            ORDER BY p.hsn_code, si.tax_rate
        `, [startDate, endDate]);

        // Table 12B - B2C HSN Summary
        const table12B = query(`
            SELECT 
                COALESCE(p.hsn_code, 'NOT_SPECIFIED') as hsn_code,
                p.name as description,
                COALESCE(p.uqc, 'OTH') as uqc,
                SUM(si.quantity) as total_quantity,
                SUM(si.amount) as total_value,
                SUM(ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2)) as taxable_value,
                si.tax_rate,
                0 as igst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as cgst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as sgst,
                0 as cess
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            JOIN products p ON si.product_id = p.id
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.sale_date BETWEEN ? AND ?
            AND (c.gst_no IS NULL OR c.gst_no = '')
            GROUP BY p.hsn_code, p.uqc, si.tax_rate
            ORDER BY p.hsn_code, si.tax_rate
        `, [startDate, endDate]);

        // Calculate Summary Totals
        const calculateTotals = (data) => {
            return data.reduce((acc, row) => ({
                taxableValue: acc.taxableValue + (row.taxable_value || 0),
                igst: acc.igst + (row.igst || 0),
                cgst: acc.cgst + (row.cgst || 0),
                sgst: acc.sgst + (row.sgst || 0),
                cess: acc.cess + (row.cess || 0)
            }), { taxableValue: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 });
        };

        const summary = {
            table4A: calculateTotals(table4A),
            table5: calculateTotals(table5),
            table7: calculateTotals(table7),
            table12A: calculateTotals(table12A),
            table12B: calculateTotals(table12B),
            grandTotal: {
                taxableValue: 0,
                igst: 0,
                cgst: 0,
                sgst: 0,
                cess: 0,
                totalTax: 0
            }
        };

        // Calculate grand totals
        ['table4A', 'table5', 'table7'].forEach(table => {
            summary.grandTotal.taxableValue += summary[table].taxableValue;
            summary.grandTotal.igst += summary[table].igst;
            summary.grandTotal.cgst += summary[table].cgst;
            summary.grandTotal.sgst += summary[table].sgst;
            summary.grandTotal.cess += summary[table].cess;
        });
        summary.grandTotal.totalTax = summary.grandTotal.igst + summary.grandTotal.cgst + summary.grandTotal.sgst + summary.grandTotal.cess;

        return {
            // Official GST Tables
            table4: {
                table4A,  // Regular B2B supplies
                table4B: [],  // Reverse charge supplies (placeholder)
                table4C: []   // E-commerce supplies (placeholder)
            },
            table5,      // B2C Large
            table7,      // B2C Others
            table12: {
                table12A,  // HSN Summary B2B
                table12B   // HSN Summary B2C
            },

            // Summary and metadata
            summary,
            period: { startDate, endDate },

            // Legacy fields for backward compatibility
            b2b: table4A,
            b2cLarge: table5,
            b2cSmall: table7
        };
    });

    // GSTR-3B: Monthly Summary Return (Official Indian GST Format)
    ipcMain.handle('reports:gstr3b', async (event, filters) => {
        const { startDate, endDate } = filters;

        // SECTION 3.1 - Tax on outward and reverse charge inward supplies

        // 3.1(a) - Outward taxable supplies (other than zero-rated, nil-rated and exempted)
        const section3_1a = query(`
            SELECT 
                SUM(ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2)) as taxable_value,
                0 as igst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as cgst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as sgst,
                0 as cess
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            WHERE s.sale_date BETWEEN ? AND ?
            AND si.tax_rate > 0
        `, [startDate, endDate]);

        // 3.1(b) - Outward taxable supplies (zero-rated) - Exports, SEZ
        const section3_1b = [{
            taxable_value: 0,
            igst: 0,
            cgst: 0,
            sgst: 0,
            cess: 0
        }];

        // 3.1(c) - Other outward supplies (nil rated, exempted)
        const section3_1c = [{
            taxable_value: 0
        }];

        // 3.1(d) - Inward supplies (liable to reverse charge)
        const section3_1d = [{
            taxable_value: 0,
            igst: 0,
            cgst: 0,
            sgst: 0,
            cess: 0
        }];

        // 3.1(e) - Non-GST outward supplies
        const section3_1e = [{
            taxable_value: 0
        }];

        // TABLE 4 - Eligible ITC (Input Tax Credit)

        // 4(A) - ITC Available (whether in full or part)
        // 4(A)(5) - All other ITC (from purchases - most common for retail/inventory)
        const table4A_others = query(`
            SELECT 
                0 as igst,
                SUM(ROUND((pi.amount * pi.tax_rate / (100 + pi.tax_rate)) / 2, 2)) as cgst,
                SUM(ROUND((pi.amount * pi.tax_rate / (100 + pi.tax_rate)) / 2, 2)) as sgst,
                0 as cess
            FROM purchase_items pi
            JOIN purchases p ON pi.purchase_id = p.id
            WHERE p.purchase_date BETWEEN ? AND ?
        `, [startDate, endDate]);

        const table4A = {
            imports: { igst: 0, cess: 0 },  // 4(A)(1)
            importServices: { igst: 0, cess: 0 },  // 4(A)(2)
            reverseCharge: { igst: 0, cgst: 0, sgst: 0, cess: 0 },  // 4(A)(3)
            isd: { igst: 0, cgst: 0, sgst: 0, cess: 0 },  // 4(A)(4)
            others: table4A_others[0] || { igst: 0, cgst: 0, sgst: 0, cess: 0 }  // 4(A)(5)
        };

        // Calculate total ITC available
        const totalITCAvailable = {
            igst: table4A.imports.igst + table4A.importServices.igst + table4A.reverseCharge.igst + table4A.isd.igst + table4A.others.igst,
            cgst: table4A.reverseCharge.cgst + table4A.isd.cgst + table4A.others.cgst,
            sgst: table4A.reverseCharge.sgst + table4A.isd.sgst + table4A.others.sgst,
            cess: table4A.imports.cess + table4A.importServices.cess + table4A.reverseCharge.cess + table4A.isd.cess + table4A.others.cess
        };

        // 4(B) - ITC Reversed
        const table4B = {
            // 4(B)(1) - As per rules 38, 42 & 43 of CGST Rules and section 17(5)
            rules: { igst: 0, cgst: 0, sgst: 0, cess: 0 },
            // 4(B)(2) - Others (including reversal of ITC under Rule 37)
            others: { igst: 0, cgst: 0, sgst: 0, cess: 0 }
        };

        const totalITCReversed = {
            igst: table4B.rules.igst + table4B.others.igst,
            cgst: table4B.rules.cgst + table4B.others.cgst,
            sgst: table4B.rules.sgst + table4B.others.sgst,
            cess: table4B.rules.cess + table4B.others.cess
        };

        // 4(C) - Net ITC Available (A - B)
        const table4C = {
            igst: totalITCAvailable.igst - totalITCReversed.igst,
            cgst: totalITCAvailable.cgst - totalITCReversed.cgst,
            sgst: totalITCAvailable.sgst - totalITCReversed.sgst,
            cess: totalITCAvailable.cess - totalITCReversed.cess
        };

        // 4(D) - Other Details
        const table4D = {
            // 4(D)(1) - ITC reclaimed (earlier reversed under Table 4(B)(2))
            reclaimed: { igst: 0, cgst: 0, sgst: 0, cess: 0 },
            // 4(D)(2) - Ineligible ITC under section 16(4) & ITC restricted due to PoS rules
            ineligible: { igst: 0, cgst: 0, sgst: 0, cess: 0 }
        };

        // SECTION 5 - Values of exempt, nil-rated and non-GST inward supplies
        const section5 = {
            interState: 0,  // From a supplier located in another State
            intraState: 0   // From a supplier located in the same State
        };

        // Calculate outward supply totals for Section 3.1
        const outwardTotal = section3_1a[0] || { taxable_value: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 };

        // Net tax liability (Outward tax - ITC)
        const netTaxLiability = {
            igst: Math.max(0, outwardTotal.igst - table4C.igst),
            cgst: Math.max(0, outwardTotal.cgst - table4C.cgst),
            sgst: Math.max(0, outwardTotal.sgst - table4C.sgst),
            cess: Math.max(0, outwardTotal.cess - table4C.cess),
            total: 0
        };
        netTaxLiability.total = netTaxLiability.igst + netTaxLiability.cgst + netTaxLiability.sgst + netTaxLiability.cess;

        return {
            // Section 3.1 - Outward Supplies
            section3_1: {
                table3_1a: section3_1a[0] || { taxable_value: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 },
                table3_1b: section3_1b[0],
                table3_1c: section3_1c[0],
                table3_1d: section3_1d[0],
                table3_1e: section3_1e[0]
            },

            // Table 4 - ITC
            table4: {
                table4A,
                table4A_total: totalITCAvailable,
                table4B,
                table4B_total: totalITCReversed,
                table4C,
                table4D
            },

            // Section 5 - Exempt/Nil/Non-GST supplies
            section5,

            // Net tax liability
            netTaxLiability,

            // Metadata
            period: { startDate, endDate },

            // Legacy fields for backward compatibility
            outwardSupplies: [outwardTotal],
            outwardSummary: outwardTotal,
            eligibleITC: [table4A.others],
            itcSummary: totalITCAvailable
        };
    });

    // HSN Summary Report (Enhanced for B2B/B2C split)
    ipcMain.handle('reports:hsnSummary', async (event, filters) => {
        const { startDate, endDate } = filters;

        // Table 12A - B2B HSN Summary
        const b2bSummary = query(`
            SELECT 
                COALESCE(p.hsn_code, 'NOT_SPECIFIED') as hsn_code,
                p.name as description,
                COALESCE(p.uqc, 'OTH') as uqc,
                SUM(si.quantity) as total_quantity,
                SUM(ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2)) as taxable_value,
                si.tax_rate,
                0 as igst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as cgst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as sgst,
                0 as cess
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            JOIN products p ON si.product_id = p.id
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.sale_date BETWEEN ? AND ?
            AND c.gst_no IS NOT NULL AND c.gst_no != ''
            GROUP BY p.hsn_code, p.uqc, si.tax_rate
            ORDER BY p.hsn_code, si.tax_rate
        `, [startDate, endDate]);

        // Table 12B - B2C HSN Summary
        const b2cSummary = query(`
            SELECT 
                COALESCE(p.hsn_code, 'NOT_SPECIFIED') as hsn_code,
                p.name as description,
                COALESCE(p.uqc, 'OTH') as uqc,
                SUM(si.quantity) as total_quantity,
                SUM(ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2)) as taxable_value,
                si.tax_rate,
                0 as igst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as cgst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as sgst,
                0 as cess
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            JOIN products p ON si.product_id = p.id
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.sale_date BETWEEN ? AND ?
            AND (c.gst_no IS NULL OR c.gst_no = '')
            GROUP BY p.hsn_code, p.uqc, si.tax_rate
            ORDER BY p.hsn_code, si.tax_rate
        `, [startDate, endDate]);

        return {
            b2bSummary,
            b2cSummary,
            hsnData: [...b2bSummary, ...b2cSummary], // For compatibility
            period: { startDate, endDate }
        };
    });

    // Detailed Tax Report
    ipcMain.handle('reports:detailedTax', async (event, filters) => {
        const { startDate, endDate } = filters;

        const taxDetails = query(`
            SELECT 
                s.id as invoice_no,
                s.sale_date,
                c.name as customer_name,
                c.gst_no as customer_gstin,
                si.tax_rate,
                ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2) as taxable_value,
                ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2) as cgst,
                ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2) as sgst,
                0 as igst,
                ROUND(si.amount * si.tax_rate / (100 + si.tax_rate), 2) as total_tax,
                si.amount as invoice_value
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.sale_date BETWEEN ? AND ?
            ORDER BY s.sale_date, s.id, si.tax_rate
        `, [startDate, endDate]);

        // Summary by tax rate
        const summary = query(`
            SELECT 
                si.tax_rate,
                COUNT(DISTINCT s.id) as invoice_count,
                SUM(ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2)) as taxable_value,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as cgst,
                SUM(ROUND((si.amount * si.tax_rate / (100 + si.tax_rate)) / 2, 2)) as sgst,
                SUM(ROUND(si.amount * si.tax_rate / (100 + si.tax_rate), 2)) as total_tax
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            WHERE s.sale_date BETWEEN ? AND ?
            GROUP BY si.tax_rate
            ORDER BY si.tax_rate
        `, [startDate, endDate]);

        return {
            details: taxDetails,
            summary,
            period: { startDate, endDate }
        };
    });

    ipcMain.handle('reports:profitLoss', async (event, filters) => {
        const sales = queryOne(`
            SELECT COALESCE(SUM(net_amount), 0) as total_sales,
            COALESCE(SUM(total_amount), 0) as total_taxable
            FROM sales
            WHERE sale_date BETWEEN ? AND ?
        `, [filters.startDate, filters.endDate]);

        const purchases = queryOne(`
            SELECT COALESCE(SUM(net_amount), 0) as total_purchases
            FROM purchases
            WHERE purchase_date BETWEEN ? AND ?
        `, [filters.startDate, filters.endDate]);

        // Calculate Cost of Goods Sold (COGS) for items sold in this period
        const cogsResult = queryOne(`
            SELECT COALESCE(SUM(si.quantity * p.purchase_rate), 0) as total_cogs
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            JOIN products p ON si.product_id = p.id
            WHERE s.sale_date BETWEEN ? AND ?
        `, [filters.startDate, filters.endDate]);

        const cogs = cogsResult ? cogsResult.total_cogs : 0;

        return {
            total_sales: sales.total_sales,
            total_taxable: sales.total_taxable,
            total_purchases: purchases.total_purchases,
            total_cogs: cogs,
            grossProfit: (sales.total_sales || 0) - cogs,
            period: filters
        };
    });

    ipcMain.handle('reports:exportPDF', async (event, reportType, data) => {
        try {
            const { BrowserWindow } = require('electron');
            const settings = store.store;

            // CoreG1 shared document design system
            const { buildDocumentHtml } = require('./doc-styles');

            const getBaseHtml = (title, content, periodText = '') => {
                // Build contact sub-row (address | phone | email | GST)
                const contactParts = [
                    settings.company_address,
                    settings.company_phone,
                    settings.company_email,
                    settings.company_gst ? `GSTIN: ${settings.company_gst}` : ''
                ].filter(Boolean);
                const contactRow = contactParts.length > 0
                    ? `<div class="doc-company-contact">${contactParts.map(p => `<span>${p}</span>`).join('')}</div>`
                    : '';
                const companyBlock = `
                    <h1>${settings.company_name || 'CoreG1'}</h1>
                    ${contactRow}
                `;
                const generatedAt = `Generated: ${new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
                const metaBlock = periodText
                    ? `<strong>Period:</strong> ${periodText}<br>${generatedAt}`
                    : generatedAt;
                return buildDocumentHtml({
                    title,
                    companyBlock,
                    metaBlock,
                    content: `<div class="doc-content">${content}</div>`,
                    footerText: `CoreG1 Management System | ${settings.company_name || 'CoreG1'}`
                });
            };

            // Generate HTML based on report type
            let reportTitle = reportType.charAt(0).toUpperCase() + reportType.slice(1) + ' Report';
            let contentHtml = '';

            if (reportType === 'sales') {
                const sales = (data && data.sales) ? data.sales : (Array.isArray(data) ? data : []);
                const summary = (data && data.summary) ? data.summary : { totalInvoices: sales.length, totalRevenue: 0 };
                const period = (data && data.period) ? data.period : { startDate: '', endDate: '' };
                const totalRev = summary.totalRevenue !== undefined ? summary.totalRevenue : sales.reduce((s, x) => s + (x.net_amount || 0), 0);
                reportTitle = 'Sales Report';
                contentHtml = `
                    <div class="doc-summary-grid">
                        <div class="doc-summary-card">
                            <span class="card-label">Total Invoices</span>
                            <span class="card-value">${summary.totalInvoices !== undefined ? summary.totalInvoices : sales.length}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Total Revenue</span>
                            <span class="card-value">&#8377;${totalRev.toFixed(2)}</span>
                        </div>
                    </div>
                    <div class="doc-section-title">Invoice Details</div>
                    <table>
                        <thead>
                            <tr>
                                <th>Invoice No</th>
                                <th>Date</th>
                                <th>Customer</th>
                                <th>Mode</th>
                                <th>Status</th>
                                <th>Subtotal</th>
                                <th>Tax</th>
                                <th>Net Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${sales.length === 0 ? `
                                <tr><td colspan="8" class="doc-no-data">No sales records found for the selected period.</td></tr>
                            ` : sales.map(sale => `
                                <tr>
                                    <td><strong>INV-${sale.id}</strong></td>
                                    <td>${sale.sale_date}</td>
                                    <td>${sale.customer_name || 'Walk-in'}</td>
                                    <td>${sale.payment_mode || 'CASH'}</td>
                                    <td><span class="status-badge ${sale.payment_status === 'PAID' ? 'status-paid' : 'status-pending'}">${sale.payment_status || 'PAID'}</span></td>
                                    <td>₹${(sale.total_amount || 0).toFixed(2)}</td>
                                    <td>₹${(sale.tax_amount || 0).toFixed(2)}</td>
                                    <td><strong>₹${(sale.net_amount || 0).toFixed(2)}</strong></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                `;
                const htmlContent = getBaseHtml(reportTitle, contentHtml, `${period.startDate || ''} to ${period.endDate || ''}`);
                await generatePDF(htmlContent, `sales_report_${Date.now()}.pdf`, true);
                return { success: true };

            } else if (reportType === 'purchases') {
                const purchases = (data && data.purchases) ? data.purchases : (Array.isArray(data) ? data : []);
                const period = (data && data.period) ? data.period : { startDate: '', endDate: '' };
                reportTitle = 'Purchase Report';
                const totalPur = purchases.reduce((acc, curr) => acc + (curr.net_amount || 0), 0);
                contentHtml = `
                    <div class="doc-summary-grid">
                        <div class="doc-summary-card">
                            <span class="card-label">Total Records</span>
                            <span class="card-value">${purchases.length}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Total Purchase</span>
                            <span class="card-value">&#8377;${totalPur.toFixed(2)}</span>
                        </div>
                    </div>
                    <div class="doc-section-title">Purchase Details</div>
                    <table>
                        <thead>
                            <tr>
                                <th>Invoice No</th>
                                <th>Date</th>
                                <th>Supplier</th>
                                <th>Items</th>
                                <th>Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${purchases.length === 0 ? `
                                <tr><td colspan="5" class="doc-no-data">No purchase records found for the selected period.</td></tr>
                            ` : purchases.map(item => `
                                <tr>
                                    <td><strong>${item.invoice_no}</strong></td>
                                    <td>${item.purchase_date}</td>
                                    <td>${item.supplier_name || 'Generic'}</td>
                                    <td>${item.item_count || 0}</td>
                                    <td><strong>₹${(item.net_amount || 0).toFixed(2)}</strong></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                `;
                const purchaseHtml = getBaseHtml(reportTitle, contentHtml, `${period.startDate || ''} to ${period.endDate || ''}`);
                await generatePDF(purchaseHtml, `purchase_report_${Date.now()}.pdf`, true);
                return { success: true };

            } else if (reportType === 'inventory') {
                const inventory = Array.isArray(data) ? data : ((data && data.inventory) || []);
                reportTitle = 'Inventory Status Report';
                const estValue = inventory.reduce((acc, curr) => acc + ((curr.quantity || 0) * (curr.mrp || 0)), 0);
                contentHtml = `
                    <div class="doc-summary-grid">
                        <div class="doc-summary-card">
                            <span class="card-label">Total Items</span>
                            <span class="card-value">${inventory.length}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Estimated Value</span>
                            <span class="card-value">&#8377;${estValue.toFixed(2)}</span>
                        </div>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th>Code</th>
                                <th>Product</th>
                                <th>Batch</th>
                                <th>Expiry</th>
                                <th>Qty</th>
                                <th>MRP</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${inventory.length === 0 ? `
                                <tr><td colspan="6" class="doc-no-data">No inventory items available.</td></tr>
                            ` : inventory.map(item => `
                                <tr>
                                    <td>${item.product_code}</td>
                                    <td><strong>${item.product_name}</strong></td>
                                    <td>${item.batch_no}</td>
                                    <td>${item.expiry_date || 'N/A'}</td>
                                    <td>${item.quantity || 0}</td>
                                    <td>₹${(item.mrp || 0).toFixed(2)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                `;
                const inventoryHtml = getBaseHtml(reportTitle, contentHtml);
                await generatePDF(inventoryHtml, `inventory_status_${Date.now()}.pdf`, true);
                return { success: true };

            } else if (reportType === 'gst') {
                const summary = (data && data.summary) ? data.summary : (Array.isArray(data) ? data : []);
                const period = (data && data.period) ? data.period : { startDate: '', endDate: '' };
                reportTitle = 'GST Summary Report';
                contentHtml = `
                    <div class="doc-section-title">Tax Summary by Rates</div>
                    <table>
                        <thead>
                            <tr>
                                <th>Tax Rate (%)</th>
                                <th>Taxable Amount</th>
                                <th>Tax Total</th>
                                <th>Invoices</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${summary.length === 0 ? `
                                <tr><td colspan="4" class="doc-no-data">No tax data available for the selected period.</td></tr>
                            ` : summary.map(item => `
                                <tr>
                                    <td>${item.tax_rate}%</td>
                                    <td>₹${(item.taxable_amount || 0).toFixed(2)}</td>
                                    <td>₹${(item.tax_total || 0).toFixed(2)}</td>
                                    <td>${item.invoice_count || 0}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                `;
                const gstHtml = getBaseHtml(reportTitle, contentHtml, `${period.startDate || ''} to ${period.endDate || ''}`);
                await generatePDF(gstHtml, `gst_summary_${Date.now()}.pdf`, false);
                return { success: true };

            } else if (reportType === 'gstr1') {
                const table4 = (data && data.table4) ? data.table4 : { table4A: [] };
                const table5 = (data && data.table5) ? data.table5 : [];
                const table7 = (data && data.table7) ? data.table7 : [];
                const table12 = (data && data.table12) ? data.table12 : { table12A: [], table12B: [] };
                const period = (data && data.period) ? data.period : { startDate: '', endDate: '' };
                const grandTotal = (data && data.summary && data.summary.grandTotal) ? data.summary.grandTotal : { taxableValue: 0, cgst: 0, sgst: 0, totalTax: 0 };
                reportTitle = 'GSTR-1 Statement';

                contentHtml = `
                    <div class="doc-summary-grid">
                        <div class="doc-summary-card">
                            <span class="card-label">Taxable Value</span>
                            <span class="card-value">&#8377;${(grandTotal.taxableValue || 0).toFixed(2)}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Total CGST</span>
                            <span class="card-value">&#8377;${(grandTotal.cgst || 0).toFixed(2)}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Total SGST</span>
                            <span class="card-value">&#8377;${(grandTotal.sgst || 0).toFixed(2)}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Total Tax</span>
                            <span class="card-value">&#8377;${(grandTotal.totalTax || 0).toFixed(2)}</span>
                        </div>
                    </div>

                    ${(table4.table4A && table4.table4A.length > 0) ? `
                        <div class="doc-section-title">Table 4: B2B Supplies</div>
                        <table>
                            <thead>
                                <tr>
                                    <th>GSTIN</th>
                                    <th>Invoice</th>
                                    <th>Date</th>
                                    <th>Value</th>
                                    <th>Taxable</th>
                                    <th>CGST</th>
                                    <th>SGST</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${table4.table4A.map(row => `
                                    <tr>
                                        <td>${row.recipient_gstin}</td>
                                        <td>${row.invoice_no}</td>
                                        <td>${row.invoice_date}</td>
                                        <td>₹${(row.invoice_value || 0).toFixed(2)}</td>
                                        <td>₹${(row.taxable_value || 0).toFixed(2)}</td>
                                        <td>₹${(row.cgst || 0).toFixed(2)}</td>
                                        <td>₹${(row.sgst || 0).toFixed(2)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    ` : ''}

                    ${table7.length > 0 ? `
                        <div class="doc-section-title">Table 7: B2C Others</div>
                        <table>
                            <thead>
                                <tr>
                                    <th>POS</th>
                                    <th>Rate</th>
                                    <th>Invoices</th>
                                    <th>Taxable</th>
                                    <th>CGST</th>
                                    <th>SGST</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${table7.map(row => `
                                    <tr>
                                        <td>${row.place_of_supply}</td>
                                        <td>${row.tax_rate}%</td>
                                        <td>${row.invoice_count}</td>
                                        <td>₹${(row.taxable_value || 0).toFixed(2)}</td>
                                        <td>₹${(row.cgst || 0).toFixed(2)}</td>
                                        <td>₹${(row.sgst || 0).toFixed(2)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    ` : ''}

                    ${table5 && table5.length > 0 ? `
                        <div class="doc-section-title">Table 5: B2C Large Supplies</div>
                        <table>
                            <thead>
                                <tr>
                                    <th>Invoice</th>
                                    <th>Date</th>
                                    <th>POS</th>
                                    <th>Value</th>
                                    <th>Taxable</th>
                                    <th>CGST</th>
                                    <th>SGST</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${table5.map(row => `
                                    <tr>
                                        <td>${row.invoice_no}</td>
                                        <td>${row.invoice_date}</td>
                                        <td>${row.place_of_supply}</td>
                                        <td>₹${(row.invoice_value || 0).toFixed(2)}</td>
                                        <td>₹${(row.taxable_value || 0).toFixed(2)}</td>
                                        <td>₹${(row.cgst || 0).toFixed(2)}</td>
                                        <td>₹${(row.sgst || 0).toFixed(2)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    ` : ''}

                    ${((table12?.table12A?.length || 0) + (table12?.table12B?.length || 0)) > 0 ? `
                        <div class="doc-section-title">Table 12: HSN Summary</div>
                        <table>
                            <thead>
                                <tr>
                                    <th>HSN</th>
                                    <th>Description</th>
                                    <th>Qty</th>
                                    <th>Value</th>
                                    <th>Taxable</th>
                                    <th>CGST</th>
                                    <th>SGST</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${[...(table12?.table12A || []), ...(table12?.table12B || [])].map(row => `
                                    <tr>
                                        <td>${row.hsn_code}</td>
                                        <td>${row.description || '-'}</td>
                                        <td>${row.total_quantity}</td>
                                        <td>₹${(row.total_value || 0).toFixed(2)}</td>
                                        <td>₹${(row.taxable_value || 0).toFixed(2)}</td>
                                        <td>₹${(row.cgst || 0).toFixed(2)}</td>
                                        <td>₹${(row.sgst || 0).toFixed(2)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    ` : ''}
                `;
                const gstr1Html = getBaseHtml(reportTitle, contentHtml, `${period.startDate || ''} to ${period.endDate || ''}`);
                await generatePDF(gstr1Html, `GSTR1_${Date.now()}.pdf`, true);
                return { success: true };

            } else if (reportType === 'gstr3b') {
                const section3_1 = (data && data.section3_1) ? data.section3_1 : { table3_1a: { taxable_value: 0, cgst: 0, sgst: 0 }, table3_1d: { taxable_value: 0, cgst: 0, sgst: 0 } };
                const table4 = (data && data.table4) ? data.table4 : { table4A: { others: { cgst: 0, sgst: 0 } }, table4C: { cgst: 0, sgst: 0 } };
                const netTaxLiability = (data && data.netTaxLiability) ? data.netTaxLiability : { total: 0 };
                const period = (data && data.period) ? data.period : { startDate: '', endDate: '' };
                reportTitle = 'GSTR-3B Monthly Return';
                contentHtml = `
                    <div class="doc-summary-grid">
                        <div class="doc-summary-card">
                            <span class="card-label">Tax Payable</span>
                            <span class="card-value">&#8377;${(netTaxLiability.total || 0).toFixed(2)}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Net ITC</span>
                            <span class="card-value">&#8377;${((table4.table4C?.cgst || 0) + (table4.table4C?.sgst || 0)).toFixed(2)}</span>
                        </div>
                    </div>
                    <div class="doc-section-title">3.1 Outward &amp; Inward Reverse Charge Supplies</div>
                    <table>
                        <thead>
                            <tr>
                                <th>Nature of Supplies</th>
                                <th>Taxable Value</th>
                                <th>CGST</th>
                                <th>SGST</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Outward taxable supplies</td>
                                <td>₹${(section3_1.table3_1a?.taxable_value || 0).toFixed(2)}</td>
                                <td>₹${(section3_1.table3_1a?.cgst || 0).toFixed(2)}</td>
                                <td>₹${(section3_1.table3_1a?.sgst || 0).toFixed(2)}</td>
                            </tr>
                            <tr>
                                <td>Inward supplies (Reverse Charge)</td>
                                <td>₹${(section3_1.table3_1d?.taxable_value || 0).toFixed(2)}</td>
                                <td>₹${(section3_1.table3_1d?.cgst || 0).toFixed(2)}</td>
                                <td>₹${(section3_1.table3_1d?.sgst || 0).toFixed(2)}</td>
                            </tr>
                        </tbody>
                    </table>
                    <div class="doc-section-title">4. Eligible ITC</div>
                    <table>
                        <thead>
                            <tr>
                                <th>ITC Category</th>
                                <th>CGST</th>
                                <th>SGST</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>(A) ITC Available (All other)</td>
                                <td>₹${(table4.table4A?.others?.cgst || 0).toFixed(2)}</td>
                                <td>₹${(table4.table4A?.others?.sgst || 0).toFixed(2)}</td>
                            </tr>
                            <tr>
                                <td>(B) Net ITC Available</td>
                                <td><strong>₹${(table4.table4C?.cgst || 0).toFixed(2)}</strong></td>
                                <td><strong>₹${(table4.table4C?.sgst || 0).toFixed(2)}</strong></td>
                            </tr>
                        </tbody>
                    </table>
                `;
                const gstr3bHtml = getBaseHtml(reportTitle, contentHtml, `${period.startDate || ''} to ${period.endDate || ''}`);
                await generatePDF(gstr3bHtml, `GSTR3B_${Date.now()}.pdf`, false);
                return { success: true };

            } else if (reportType === 'hsnSummary') {
                const b2bSummary = (data && data.b2bSummary) ? data.b2bSummary : [];
                const b2cSummary = (data && data.b2cSummary) ? data.b2cSummary : [];
                const period = (data && data.period) ? data.period : { startDate: '', endDate: '' };
                reportTitle = 'HSN Summary';
                contentHtml = `
                    ${(b2bSummary?.length || 0) > 0 ? `
                        <div class="doc-section-title">B2B HSN Summary</div>
                        <table>
                            <thead>
                                <tr>
                                    <th>HSN</th>
                                    <th>Description</th>
                                    <th>Qty</th>
                                    <th>Taxable</th>
                                    <th>Rate</th>
                                    <th>CGST</th>
                                    <th>SGST</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${b2bSummary.map(row => `
                                    <tr>
                                        <td>${row.hsn_code}</td>
                                        <td>${row.description || '-'}</td>
                                        <td>${row.total_quantity}</td>
                                        <td>₹${(row.taxable_value || 0).toFixed(2)}</td>
                                        <td>${row.tax_rate}%</td>
                                        <td>₹${(row.cgst || 0).toFixed(2)}</td>
                                        <td>₹${(row.sgst || 0).toFixed(2)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    ` : ''
                    }

                    ${(b2cSummary?.length || 0) > 0 ? `
                        <div class="doc-section-title">B2C HSN Summary</div>
                        <table>
                            <thead>
                                <tr>
                                    <th>HSN</th>
                                    <th>Description</th>
                                    <th>UQC</th>
                                    <th>Total Qty</th>
                                    <th>Taxable Value</th>
                                    <th>Rate</th>
                                    <th>CGST</th>
                                    <th>SGST</th>
                                    <th>Total Tax</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${b2cSummary.map(row => `
                                    <tr>
                                        <td>${row.hsn_code}</td>
                                        <td>${row.description || '-'}</td>
                                        <td>${row.uqc || 'NOS'}</td>
                                        <td>${row.total_quantity}</td>
                                        <td>₹${(row.taxable_value || 0).toFixed(2)}</td>
                                        <td>${row.tax_rate}%</td>
                                        <td>₹${(row.cgst || 0).toFixed(2)}</td>
                                        <td>₹${(row.sgst || 0).toFixed(2)}</td>
                                        <td>₹${((row.cgst || 0) + (row.sgst || 0)).toFixed(2)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    ` : ''
                    }
                    ${((b2bSummary?.length || 0) === 0 && (b2cSummary?.length || 0) === 0) ? `
                        <div class="doc-no-data">No HSN summary data available for the selected period.</div>
                    ` : ''}
                `;
                const hsnHtml = getBaseHtml(reportTitle, contentHtml, `${period.startDate || ''} to ${period.endDate || ''}`);
                await generatePDF(hsnHtml, `HSN_Summary_${Date.now()}.pdf`, true);
                return { success: true };

            } else if (reportType === 'detailedTax') {
                const details = (data && data.details) ? data.details : (Array.isArray(data) ? data : []);
                const period = (data && data.period) ? data.period : { startDate: '', endDate: '' };
                reportTitle = 'Detailed Tax Report';
                contentHtml = `
                    <div class="doc-summary-grid">
                        <div class="doc-summary-card">
                            <span class="card-label">Total Taxable</span>
                            <span class="card-value">&#8377;${details.reduce((acc, curr) => acc + (curr.taxable_value || 0), 0).toFixed(2)}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Total Tax</span>
                            <span class="card-value">&#8377;${details.reduce((acc, curr) => acc + (curr.total_tax || 0), 0).toFixed(2)}</span>
                        </div>
                    </div>
                    <div class="doc-section-title">Tax Details by Invoice</div>
                    <table>
                        <thead>
                            <tr>
                                <th>Invoice</th>
                                <th>Date</th>
                                <th>Customer</th>
                                <th>Rate</th>
                                <th>Taxable</th>
                                <th>Total Tax</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${details.length === 0 ? `
                                <tr><td colspan="6" class="doc-no-data">No tax transactions found for the selected period.</td></tr>
                            ` : details.map(item => `
                                <tr>
                                    <td>${item.invoice_no}</td>
                                    <td>${item.sale_date}</td>
                                    <td>${item.customer_name || 'Walk-in'}</td>
                                    <td>${item.tax_rate}%</td>
                                    <td>₹${(item.taxable_value || 0).toFixed(2)}</td>
                                    <td>₹${(item.total_tax || 0).toFixed(2)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                `;
                const taxHtml = getBaseHtml(reportTitle, contentHtml, `${period.startDate || ''} to ${period.endDate || ''}`);
                await generatePDF(taxHtml, `detailedTax_report_${Date.now()}.pdf`, true);
                return { success: true };

            } else if (reportType === 'profitLoss') {
                reportTitle = 'Profit & Loss Statement';
                const totalSales = (data && data.total_sales) || 0;
                const totalPurchases = (data && data.total_purchases) || 0;
                const totalCogs = (data && data.total_cogs) || 0;
                const grossProfit = (data && data.grossProfit !== undefined) ? data.grossProfit : (totalSales - totalCogs);
                const period = (data && data.period) ? data.period : { startDate: '', endDate: '' };
                contentHtml = `
                    <div class="doc-summary-grid">
                        <div class="doc-summary-card">
                            <span class="card-label">Total Sales</span>
                            <span class="card-value">&#8377;${totalSales.toFixed(2)}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Total Purchases</span>
                            <span class="card-value">&#8377;${totalPurchases.toFixed(2)}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Cost of Goods Sold</span>
                            <span class="card-value">&#8377;${totalCogs.toFixed(2)}</span>
                        </div>
                        <div class="doc-summary-card">
                            <span class="card-label">Gross Profit</span>
                            <span class="card-value">&#8377;${grossProfit.toFixed(2)}</span>
                        </div>
                    </div>
                `;
                const plHtml = getBaseHtml(reportTitle, contentHtml, `${period.startDate || ''} to ${period.endDate || ''}`);
                await generatePDF(plHtml, `profitLoss_report_${Date.now()}.pdf`, false);
                return { success: true };
            }

            // Centralized PDF generation logic
            async function generatePDF(html, filename, landscape = false) {
                const printWindow = new BrowserWindow({ show: false });
                await printWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
                const pdfOptions = { marginsType: 1, printBackground: true, landscape };
                const pdfData = await printWindow.webContents.printToPDF(pdfOptions);
                const result = await dialog.showSaveDialog({
                    defaultPath: filename,
                    filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
                });
                if (!result.canceled && result.filePath) {
                    fs.writeFileSync(result.filePath, pdfData);
                }
                printWindow.close();
            }

            // Fallback for any unhandled reportType
            const fallbackHtml = getBaseHtml(reportTitle || 'Report', contentHtml || '<h1>No data available for this report type.</h1>');
            await generatePDF(fallbackHtml, `${reportType || 'report'}_${Date.now()}.pdf`);
            return { success: true };

        } catch (error) {
            console.error('PDF Export failed:', error);
            throw error;
        }
    });

    ipcMain.handle('reports:exportExcel', async (event, reportType, data) => {
        try {
            let csv = '';
            let headers = [];

            if (reportType === 'sales') {
                // Use ExcelJS for proper Excel export
                return await exportSalesExcel(data, dialog);
            } else if (reportType === 'purchases') {
                // CSV fallback for other report types
                headers = ['Invoice No', 'Date', 'Supplier', 'Net Amount'];
                csv = headers.join(',') + '\n';
                (data || []).forEach(item => {
                    csv += `"${item.invoice_no}",${item.purchase_date},"${item.supplier_name || 'Generic'}",${item.net_amount}\n`;
                });
            } else if (reportType === 'inventory') {
                headers = ['Code', 'Product', 'Batch', 'Expiry', 'Qty', 'MRP', 'Rate'];
                csv = headers.join(',') + '\n';
                (data || []).forEach(item => {
                    csv += `"${item.product_code}","${item.product_name}","${item.batch_no}",${item.expiry_date},${item.quantity},${item.mrp},${item.sale_rate}\n`;
                });
            } else if (reportType === 'gst') {
                headers = ['Tax Rate', 'Taxable Amount', 'Tax Total', 'Invoices'];
                csv = headers.join(',') + '\n';
                (data || []).forEach(item => {
                    csv += `${item.tax_rate},${item.taxable_amount},${item.tax_total},${item.invoice_count}\n`;
                });
            } else if (reportType === 'gstr1') {
                return await exportGSTR1Excel(data, dialog);
            } else if (reportType === 'gstr3b') {
                return await exportGSTR3BExcel(data, dialog);
            } else if (reportType === 'hsnSummary') {
                return await exportHSNSummaryExcel(data, dialog);
            } else if (reportType === 'detailedTax') {
                headers = ['Invoice No', 'Date', 'Customer', 'GSTIN', 'Tax Rate', 'Taxable Value', 'CGST', 'SGST', 'Total Tax', 'Invoice Value'];
                csv = headers.join(',') + '\n';
                ((data && data.details) || []).forEach(item => {
                    csv += `${item.invoice_no},${item.sale_date},"${item.customer_name || 'Walk-in'}","${item.customer_gstin || ''}",${item.tax_rate},${item.taxable_value},${item.cgst},${item.sgst},${item.total_tax},${item.invoice_value}\n`;
                });
            } else if (reportType === 'profitLoss') {
                headers = ['Metric', 'Value'];
                csv = headers.join(',') + '\n';
                csv += `Total Sales,${data.total_sales}\n`;
                csv += `Taxable Sales,${data.total_taxable}\n`;
                csv += `Total Purchases,${data.total_purchases}\n`;
                csv += `Gross Profit,${data.grossProfit}\n`;
            }

            const result = await dialog.showSaveDialog({
                title: 'Save Excel Report (CSV)',
                defaultPath: `${reportType}_report_${Date.now()}.csv`,
                filters: [{ name: 'CSV Files', extensions: ['csv'] }]
            });

            if (!result.canceled && result.filePath) {
                fs.writeFileSync(result.filePath, csv);
                return { success: true, path: result.filePath };
            }

            return { success: false };
        } catch (error) {
            console.error('CSV Export failed:', error);
            throw error;
        }
    });

    // ============ Dashboard ============
    ipcMain.handle('dashboard:getStats', async () => {
        const today = getLocalDateString();
        const currentMonth = today.substring(0, 7);
        const currentYear = today.substring(0, 4);

        const todaySales = queryOne(`
            SELECT COALESCE(SUM(net_amount), 0) as total
            FROM sales
            WHERE DATE(sale_date) = ?
                    `, [today]);

        const todayCredit = queryOne(`
            SELECT COALESCE(SUM(net_amount), 0) as total
            FROM sales
            WHERE DATE(sale_date) = ? AND payment_type = 'CREDIT'
                    `, [today]);

        const todayProfit = queryOne(`
            SELECT COALESCE(SUM(
                        (si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)))-- Taxable Value
                    - (si.quantity * p.purchase_rate)-- Cost Value
                    ), 0) as profit
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            JOIN products p ON si.product_id = p.id
            WHERE DATE(s.sale_date) = ?
                    `, [today]);

        const monthSales = queryOne(`
            SELECT COALESCE(SUM(net_amount), 0) as total
            FROM sales
            WHERE strftime('%Y-%m', sale_date) = ?
                    `, [currentMonth]);

        const yearSales = queryOne(`
            SELECT COALESCE(SUM(net_amount), 0) as total
            FROM sales
            WHERE strftime('%Y', sale_date) = ?
                    `, [currentYear]);

        const stockWorth = queryOne(`
            SELECT COALESCE(SUM(i.quantity * p.purchase_rate), 0) as total
            FROM inventory i
            JOIN products p ON i.product_id = p.id
                    `);

        const lowStock = query(`
            SELECT COUNT(DISTINCT p.id) as count
            FROM products p
            LEFT JOIN inventory i ON p.id = i.product_id
            GROUP BY p.id
            HAVING COALESCE(SUM(i.quantity), 0) < COALESCE(p.reorder_level, 10)
                    `);
        const lowStockCount = lowStock.length > 0 ? lowStock.length : 0;


        const expiringSoon = query(`
            SELECT COUNT(*) as count
            FROM inventory
            WHERE expiry_date <= date('now', '+30 days')
            AND quantity > 0
                    `)[0];

        // Get targets from store (defaulting to reasonable values if not set)
        const monthlyTarget = store.get('monthlySalesTarget') || 100000;
        const yearlyTarget = store.get('yearlySalesTarget') || 1200000;

        return {
            todaySales: todaySales.total,
            todayCredit: todayCredit.total,
            todayProfit: todayProfit.profit,
            monthSales: monthSales.total,
            yearSales: yearSales.total,
            totalStockWorth: stockWorth.total,
            lowStockCount: lowStockCount,
            expiringCount: expiringSoon.count,
            monthlyTarget: Number(monthlyTarget),
            yearlyTarget: Number(yearlyTarget)
        };
    });

    ipcMain.handle('dashboard:getSalesChart', async (event, period = '7days') => {
        let days = 7;
        if (period === '30days') days = 30;

        return query(`
      SELECT DATE(sale_date) as date, SUM(net_amount) as amount
      FROM sales
      WHERE sale_date >= date('now', '-' || ? || ' days')
      GROUP BY DATE(sale_date)
      ORDER BY date ASC
                    `, [days]);
    });

    ipcMain.handle('dashboard:getTopProducts', async (event, limit = 5) => {
        return query(`
      SELECT p.name, SUM(si.quantity) as total_qty
      FROM sale_items si
      JOIN products p ON si.product_id = p.id
      GROUP BY p.id
      ORDER BY total_qty DESC
                LIMIT ?
                    `, [limit]);
    });

    ipcMain.handle('dashboard:getBrandSales', async () => {
        const today = getLocalDateString();
        const currentMonth = today.substring(0, 7);
        const currentYear = today.substring(0, 4);

        // Brand = supplier (party) linked through purchase_items → purchases → suppliers
        // Products bought from a supplier are that supplier's brand.
        // We link sale_items → products → purchase_items (last purchase) → purchases → suppliers
        const monthBrand = query(`
            SELECT 
                COALESCE(s.name, 'Unknown Brand') as brand,
                COALESCE(SUM(si.amount), 0) as total_sales,
                COALESCE(SUM(si.quantity), 0) as total_qty
            FROM sale_items si
            JOIN sales sl ON si.sale_id = sl.id
            JOIN products p ON si.product_id = p.id
            LEFT JOIN (
                SELECT pi.product_id, MIN(pu.supplier_id) as supplier_id
                FROM purchase_items pi
                JOIN purchases pu ON pi.purchase_id = pu.id
                GROUP BY pi.product_id
            ) lp ON lp.product_id = p.id
            LEFT JOIN suppliers s ON s.id = lp.supplier_id
            WHERE strftime('%Y-%m', sl.sale_date) = ?
            GROUP BY COALESCE(s.name, 'Unknown Brand')
            ORDER BY total_sales DESC
        `, [currentMonth]);

        const yearBrand = query(`
            SELECT 
                COALESCE(s.name, 'Unknown Brand') as brand,
                COALESCE(SUM(si.amount), 0) as total_sales,
                COALESCE(SUM(si.quantity), 0) as total_qty
            FROM sale_items si
            JOIN sales sl ON si.sale_id = sl.id
            JOIN products p ON si.product_id = p.id
            LEFT JOIN (
                SELECT pi.product_id, MIN(pu.supplier_id) as supplier_id
                FROM purchase_items pi
                JOIN purchases pu ON pi.purchase_id = pu.id
                GROUP BY pi.product_id
            ) lp ON lp.product_id = p.id
            LEFT JOIN suppliers s ON s.id = lp.supplier_id
            WHERE strftime('%Y', sl.sale_date) = ?
            GROUP BY COALESCE(s.name, 'Unknown Brand')
            ORDER BY total_sales DESC
        `, [currentYear]);

        return { monthBrand, yearBrand };
    });

    ipcMain.handle('reports:brandStock', async () => {
        return query(`
            SELECT 
                COALESCE(s.name, 'Unknown Brand') as brand,
                COUNT(DISTINCT p.id) as product_count,
                COALESCE(SUM(i.quantity), 0) as total_quantity,
                COALESCE(SUM(i.quantity * p.purchase_rate), 0) as stock_value,
                COALESCE(SUM(i.quantity * p.sale_rate), 0) as mrp_value
            FROM products p
            LEFT JOIN inventory i ON i.product_id = p.id
            LEFT JOIN (
                SELECT pi.product_id, MIN(pu.supplier_id) as supplier_id
                FROM purchase_items pi
                JOIN purchases pu ON pi.purchase_id = pu.id
                GROUP BY pi.product_id
            ) lp ON lp.product_id = p.id
            LEFT JOIN suppliers s ON s.id = lp.supplier_id
            GROUP BY COALESCE(s.name, 'Unknown Brand')
            ORDER BY stock_value DESC
        `);
    });

    ipcMain.handle('reports:brandSales', async (event, filters = {}) => {
        const today = getLocalDateString();
        const firstOfMonth = getLocalDateString(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
        const startDate = filters.startDate || firstOfMonth;
        const endDate = filters.endDate || today;
        return query(`
            SELECT 
                COALESCE(s.name, 'Unknown Brand') as brand,
                COUNT(DISTINCT sl.id) as invoice_count,
                COALESCE(SUM(si.quantity), 0) as total_qty,
                COALESCE(SUM(si.amount), 0) as total_sales,
                COALESCE(SUM(si.amount - (si.quantity * p.purchase_rate)), 0) as gross_profit
            FROM sale_items si
            JOIN sales sl ON si.sale_id = sl.id
            JOIN products p ON si.product_id = p.id
            LEFT JOIN (
                SELECT pi.product_id, MIN(pu.supplier_id) as supplier_id
                FROM purchase_items pi
                JOIN purchases pu ON pi.purchase_id = pu.id
                GROUP BY pi.product_id
            ) lp ON lp.product_id = p.id
            LEFT JOIN suppliers s ON s.id = lp.supplier_id
            WHERE sl.sale_date BETWEEN ? AND ?
            GROUP BY COALESCE(s.name, 'Unknown Brand')
            ORDER BY total_sales DESC
        `, [startDate, endDate]);
    });


    // ============ Settings ============
    ipcMain.handle('settings:get', async (event, key) => {
        return store.get(key);
    });

    ipcMain.handle('settings:set', async (event, key, value) => {
        store.set(key, value);
        return { success: true };
    });

    ipcMain.handle('settings:getAll', async () => {
        return store.store;
    });

    // ============ File Operations ============
    ipcMain.handle('file:select', async (event, options) => {
        const result = await dialog.showOpenDialog(options);
        return result;
    });

    ipcMain.handle('file:save', async (event, options) => {
        const result = await dialog.showSaveDialog(options);
        return result;
    });

    // ============ App ============
    ipcMain.handle('app:getVersion', async () => {
        return app.getVersion();
    });

    ipcMain.handle('app:isPackaged', async () => {
        return app.isPackaged;
    });

    ipcMain.handle('app:quit', async () => {
        app.quit();
    });

    // ============ Barcode Scanner ============
    ipcMain.handle('products:searchByBarcode', async (event, barcode) => {
        return queryOne('SELECT * FROM products WHERE barcode = ?', [barcode]);
    });

    // ============ Backup Operations ============
    if (backupManager) {
        ipcMain.handle('backup:create', async () => {
            return await backupManager.createBackup();
        });

        ipcMain.handle('backup:list', async () => {
            return await backupManager.listBackups();
        });

        ipcMain.handle('backup:restore', async (event, backupPath) => {
            return await backupManager.restoreBackup(backupPath);
        });

        ipcMain.handle('backup:stats', async () => {
            return await backupManager.getStats();
        });
    }

    // ============ Alert Operations ============
    if (alertManager) {
        ipcMain.handle('alerts:check', async () => {
            return await alertManager.checkAlerts();
        });

        ipcMain.handle('alerts:summary', async () => {
            return await alertManager.getAlertSummary();
        });

        ipcMain.handle('alerts:lowStock', async () => {
            return await alertManager.checkLowStock();
        });

        ipcMain.handle('alerts:expiring', async () => {
            return await alertManager.checkExpiringItems();
        });
    }

    // ============ Print Operations ============
    // ============ Print Operations ============
    ipcMain.handle('sales:generateInvoice', async (event, saleId) => {
        try {
            const sale = queryOne('SELECT * FROM sales WHERE id = ?', [saleId]);
            if (!sale) throw new Error('Sale not found');

            const items = query(`
                SELECT si.*, p.name as product_name, p.unit as base_unit 
                FROM sale_items si
                JOIN products p ON si.product_id = p.id
                WHERE si.sale_id = ?
                    `, [saleId]);

            let customer = { name: 'Walk-in Customer', phone: '', address: '' };
            if (sale.customer_id) {
                const c = queryOne('SELECT * FROM customers WHERE id = ?', [sale.customer_id]);
                if (c) customer = c;
            }

            const settings = store.store;

            // Load HTML template
            const templatePath = path.join(__dirname, 'invoice.html');
            let html = fs.readFileSync(templatePath, 'utf8');

            // Replace company placeholders
            html = html.replace('{{COMPANY_NAME}}', settings.company_name || 'CoreG1 Store');
            const companyContactParts = [
                settings.company_address,
                settings.company_phone ? `Phone: ${settings.company_phone}` : '',
                settings.company_email ? `Email: ${settings.company_email}` : '',
                settings.company_gst ? `GSTIN: ${settings.company_gst}` : ''
            ].filter(Boolean);
            const companyContactSpans = companyContactParts.length > 0
                ? companyContactParts.map(p => `<span>${p}</span>`).join('')
                : '<span>Address not set</span>';
            html = html.replace('{{COMPANY_CONTACT_SPANS}}', companyContactSpans);

            const licenseLine = settings.drug_license ? `<div class="license">Drug License: ${settings.drug_license}</div>` : '';
            html = html.replace('{{COMPANY_LICENSE_LINE}}', licenseLine);

            const invoicePrefix = settings.invoice_prefix || 'INV';
            html = html.replace('{{INVOICE_NO}}', `${invoicePrefix}-${sale.id.toString().padStart(6, '0')}`);
            html = html.replace('{{DATE}}', new Date(sale.sale_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }));

            html = html.replace('{{CUSTOMER_NAME}}', customer.name);
            const customerPhoneLine = customer.phone ? `<p><strong>Phone:</strong> ${customer.phone}</p>` : '';
            html = html.replace('{{CUSTOMER_PHONE_LINE}}', customerPhoneLine);

            const customerAddressLine = customer.address ? `<p><strong>Address:</strong> ${customer.address}</p>` : '';
            html = html.replace('{{CUSTOMER_ADDRESS_LINE}}', customerAddressLine);

            const customerGstLine = customer.gst_no ? `<p><strong>GSTIN:</strong> ${customer.gst_no}</p>` : '';
            html = html.replace('{{CUSTOMER_GST_LINE}}', customerGstLine);

            // CGST/SGST split (intra-state: 50/50 of tax_amount — consistent with all reports/billing UI)
            const genCgst = (sale.tax_amount || 0) / 2;
            const genSgst = (sale.tax_amount || 0) / 2;
            const genCgstRow = sale.tax_amount > 0 ? `<div class="totals-row gst-line"><span>CGST</span><span>+&#8377;${genCgst.toFixed(2)}</span></div>` : '';
            const genSgstRow = sale.tax_amount > 0 ? `<div class="totals-row gst-line"><span>SGST</span><span>+&#8377;${genSgst.toFixed(2)}</span></div>` : '';
            html = html.replace('{{CGST_ROW}}', genCgstRow);
            html = html.replace('{{SGST_ROW}}', genSgstRow);

            // Generate rows with expiry date
            const rows = items.map(item => {
                const expiryDate = item.expiry_date ? new Date(item.expiry_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }) : '-';
                const itemUnit = item.unit || item.base_unit || 'PCS';
                return `
                    <tr>
                        <td><div class="item-name">${item.product_name}</div></td>
                        <td><span class="batch-info">${item.batch_no || '-'}</span></td>
                        <td><span class="expiry-date">${expiryDate}</span></td>
                        <td class="text-right">${item.quantity} ${itemUnit}</td>
                        <td class="text-right">₹${item.rate.toFixed(2)}</td>
                        <td class="text-right">${item.discount}%</td>
                        <td class="text-right">${item.tax_rate}%</td>
                        <td class="text-right"><strong>₹${item.amount.toFixed(2)}</strong></td>
                    </tr>
                `;
            }).join('');
            html = html.replace('{{ITEMS_TABLE_ROWS}}', rows);

            html = html.replace('{{SUBTOTAL}}', sale.total_amount.toFixed(2));
            html = html.replace('{{DISCOUNT}}', sale.discount.toFixed(2));
            html = html.replace('{{TAX}}', sale.tax_amount.toFixed(2));
            html = html.replace('{{NET_AMOUNT}}', sale.net_amount.toFixed(2));

            // Create hidden window for printing
            const { BrowserWindow } = require('electron');
            const printWindow = new BrowserWindow({
                show: false,
                webPreferences: {
                    nodeIntegration: false,
                    contextIsolation: true
                }
            });

            // Load content more reliably
            const base64Html = Buffer.from(html).toString('base64');
            await printWindow.loadURL(`data:text/html;base64,${base64Html}`);

            // Ensure content is painted
            await new Promise(resolve => setTimeout(resolve, 500));

            return new Promise((resolve, reject) => {
                printWindow.webContents.print({
                    silent: false,
                    printBackground: true,
                    deviceName: ''
                }, (success, errorType) => {
                    printWindow.destroy();
                    if (success) resolve({ success: true });
                    else reject(new Error(`Print failed: ${errorType}`));
                });
            });

        } catch (error) {
            console.error('Invoice generation failed:', error);
            throw error;
        }
    });

    ipcMain.handle('sales:downloadInvoicePDF', async (event, saleId) => {
        try {
            const sale = queryOne(`
                SELECT s.*, c.name as customer_name, c.phone as customer_phone, c.address as customer_address, c.gst_no as customer_gst, c.food_license_no as customer_food_license_no
                FROM sales s LEFT JOIN customers c ON s.customer_id = c.id
                WHERE s.id = ?
            `, [saleId]);
            if (!sale) throw new Error('Sale not found');

            const items = query(`
                SELECT si.*, p.name as product_name, p.unit as base_unit
                FROM sale_items si
                JOIN products p ON si.product_id = p.id
                WHERE si.sale_id = ?
            `, [saleId]);

            let customer = { name: 'Walk-in Customer', phone: '', address: '', gst_no: '', food_license_no: '' };
            if (sale.customer_id) {
                const c = queryOne('SELECT * FROM customers WHERE id = ?', [sale.customer_id]);
                if (c) customer = c;
            }

            const settings = store.store;

            // Load HTML template
            const templatePath = path.join(__dirname, 'invoice.html');
            let html = fs.readFileSync(templatePath, 'utf8');

            // Replace company placeholders
            html = html.replace('{{COMPANY_NAME}}', settings.company_name || 'CoreG1 Store');
            const companyContactParts = [
                settings.company_address,
                settings.company_phone ? `Phone: ${settings.company_phone}` : '',
                settings.company_email ? `Email: ${settings.company_email}` : '',
                settings.company_gst ? `GSTIN: ${settings.company_gst}` : ''
            ].filter(Boolean);
            const companyContactSpans = companyContactParts.length > 0
                ? companyContactParts.map(p => `<span>${p}</span>`).join('')
                : '<span>Address not set</span>';
            html = html.replace('{{COMPANY_CONTACT_SPANS}}', companyContactSpans);

            const licenseLine = settings.drug_license ? `<div class="license">License: ${settings.drug_license}</div>` : '';
            html = html.replace('{{COMPANY_LICENSE_LINE}}', licenseLine);

            const invoicePrefix = settings.invoice_prefix || 'INV';
            html = html.replace('{{INVOICE_NO}}', `${invoicePrefix}-${sale.id.toString().padStart(6, '0')}`);
            html = html.replace('{{DATE}}', new Date(sale.sale_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }));

            html = html.replace('{{CUSTOMER_NAME}}', customer.name);
            const customerPhoneLine = customer.phone ? `<p><strong>Phone:</strong> ${customer.phone}</p>` : '';
            html = html.replace('{{CUSTOMER_PHONE_LINE}}', customerPhoneLine);

            const customerAddressLine = customer.address ? `<p><strong>Address:</strong> ${customer.address}</p>` : '';
            html = html.replace('{{CUSTOMER_ADDRESS_LINE}}', customerAddressLine);

            // Customer GSTIN (already fetched via JOIN in this handler)
            const dlGstLine = customer.gst_no ? `<p><strong>GSTIN:</strong> ${customer.gst_no}</p>` : '';
            html = html.replace('{{CUSTOMER_GST_LINE}}', dlGstLine);

            // CGST/SGST split (intra-state: 50/50 of tax_amount — consistent with all reports/billing UI)
            const dlCgst = (sale.tax_amount || 0) / 2;
            const dlSgst = (sale.tax_amount || 0) / 2;
            const dlCgstRow = sale.tax_amount > 0 ? `<div class="totals-row gst-line"><span>CGST</span><span>+&#8377;${dlCgst.toFixed(2)}</span></div>` : '';
            const dlSgstRow = sale.tax_amount > 0 ? `<div class="totals-row gst-line"><span>SGST</span><span>+&#8377;${dlSgst.toFixed(2)}</span></div>` : '';
            html = html.replace('{{CGST_ROW}}', dlCgstRow);
            html = html.replace('{{SGST_ROW}}', dlSgstRow);

            // Generate rows
            const rows = items.map(item => {
                const expiryDate = item.expiry_date ? new Date(item.expiry_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }) : '-';
                const itemUnit = item.unit || item.base_unit || 'PCS';
                return `
                    <tr>
                        <td><div class="item-name">${item.product_name}</div></td>
                        <td><span class="batch-info">${item.batch_no || '-'}</span></td>
                        <td><span class="expiry-date">${expiryDate}</span></td>
                        <td class="text-right">${item.quantity} ${itemUnit}</td>
                        <td class="text-right">₹${item.rate.toFixed(2)}</td>
                        <td class="text-right">${item.discount}%</td>
                        <td class="text-right">${item.tax_rate}%</td>
                        <td class="text-right"><strong>₹${item.amount.toFixed(2)}</strong></td>
                    </tr>
                `;
            }).join('');
            html = html.replace('{{ITEMS_TABLE_ROWS}}', rows);

            html = html.replace('{{SUBTOTAL}}', sale.total_amount.toFixed(2));
            html = html.replace('{{DISCOUNT}}', sale.discount.toFixed(2));
            html = html.replace('{{TAX}}', sale.tax_amount.toFixed(2));
            html = html.replace('{{NET_AMOUNT}}', sale.net_amount.toFixed(2));

            // Ask user where to save
            const { dialog, BrowserWindow } = require('electron');
            const invoiceNo = `${invoicePrefix}-${sale.id.toString().padStart(6, '0')}`;
            const defaultFilename = `Invoice-${invoiceNo}-${customer.name.replace(/[^a-z0-9]/gi, '_')}.pdf`;

            const { canceled, filePath } = await dialog.showSaveDialog({
                title: 'Save Invoice PDF',
                defaultPath: defaultFilename,
                filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
            });

            if (canceled || !filePath) return { success: false, message: 'Cancelled' };

            // Create hidden window to render HTML and export PDF
            const pdfWindow = new BrowserWindow({
                show: false,
                webPreferences: { nodeIntegration: false, contextIsolation: true }
            });

            const base64Html = Buffer.from(html).toString('base64');
            await pdfWindow.loadURL(`data:text/html;base64,${base64Html}`);
            await new Promise(resolve => setTimeout(resolve, 600));

            const pdfData = await pdfWindow.webContents.printToPDF({
                printBackground: true,
                pageSize: 'A4',
                margins: { marginType: 'minimum' }
            });

            pdfWindow.destroy();
            fs.writeFileSync(filePath, pdfData);

            return { success: true, filePath };
        } catch (error) {
            console.error('PDF download failed:', error);
            throw error;
        }
    });

    // ============ User Management ============
    ipcMain.handle('users:changePassword', async (event, currentPassword, newPassword) => {
        const user = queryOne('SELECT * FROM users WHERE username = "admin"');

        if (!user) return { success: false, message: 'User not found' };
        if (user.password !== currentPassword) return { success: false, message: 'Incorrect current password' };

        execute('UPDATE users SET password = ? WHERE id = ?', [newPassword, user.id]);
        return { success: true };
    });

    ipcMain.handle('users:isSetupRequired', async () => {
        const user = queryOne('SELECT password FROM users WHERE username = "admin"');
        return user && user.password === 'admin123';
    });

    ipcMain.handle('users:getProfile', async () => {
        return queryOne('SELECT id, username, full_name, email, phone, role, profile_picture FROM users WHERE username = "admin"');
    });

    ipcMain.handle('users:updateProfile', async (event, data) => {
        execute(`
            UPDATE users 
            SET full_name = ?, email = ?, phone = ?
                    WHERE username = "admin"
                        `, [data.fullName, data.email, data.phone]);
        return { success: true };
    });

    ipcMain.handle('users:uploadAvatar', async (event, filePath) => {
        try {
            const userDataPath = app.getPath('userData');
            const avatarsDir = path.join(userDataPath, 'avatars');

            if (!fs.existsSync(avatarsDir)) {
                fs.mkdirSync(avatarsDir, { recursive: true });
            }

            const ext = path.extname(filePath);
            const fileName = `avatar_${Date.now()}${ext} `;
            const destPath = path.join(avatarsDir, fileName);

            fs.copyFileSync(filePath, destPath);

            // Update user record
            // Use a custom protocol link or relative path if serving locally, but for file:// access:
            // We return the absolute path, renderer will need to handle it safely (usually requires disabling webSecurity or handling via protocol)
            // For simplicity in this offline app, we'll store the filename and construct path in renderer or serve via custom protocol.
            // Let's store absolute path for now, simpler for local electron apps.

            execute('UPDATE users SET profile_picture = ? WHERE username = "admin"', [destPath]);

            return { success: true, path: destPath };
        } catch (error) {
            console.error('Avatar upload failed:', error);
            throw error;
        }
    });

    // ============ Expenses ============
    ipcMain.handle('expenses:getAll', async (event, filters = {}) => {
        let sql = 'SELECT * FROM expenses WHERE 1=1';
        const params = [];

        if (filters.category) {
            sql += ' AND category = ?';
            params.push(filters.category);
        }

        if (filters.startDate) {
            sql += ' AND expense_date >= ?';
            params.push(filters.startDate);
        }

        if (filters.endDate) {
            sql += ' AND expense_date <= ?';
            params.push(filters.endDate);
        }

        if (filters.search) {
            sql += ' AND (description LIKE ? OR category LIKE ?)';
            params.push(`% ${filters.search}% `, ` % ${filters.search}% `);
        }

        sql += ' ORDER BY expense_date DESC, id DESC';
        return query(sql, params);
    });

    ipcMain.handle('expenses:getById', async (event, id) => {
        return queryOne('SELECT * FROM expenses WHERE id = ?', [id]);
    });

    ipcMain.handle('expenses:create', async (event, data) => {
        const result = execute(`
            INSERT INTO expenses(expense_date, category, description, amount, payment_mode)
                VALUES(?, ?, ?, ?, ?)
                    `, [data.expense_date, data.category, data.description, data.amount, data.payment_mode || 'CASH']);

        return { id: result.lastInsertRowid, ...data };
    });

    ipcMain.handle('expenses:update', async (event, id, data) => {
        execute(`
            UPDATE expenses 
            SET expense_date = ?, category = ?, description = ?, amount = ?, payment_mode = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
                    `, [data.expense_date, data.category, data.description, data.amount, data.payment_mode, id]);

        return { id, ...data };
    });

    ipcMain.handle('expenses:delete', async (event, id) => {
        execute('DELETE FROM expenses WHERE id = ?', [id]);
        return { success: true };
    });

    ipcMain.handle('expenses:getCategories', async () => {
        return query('SELECT DISTINCT category FROM expenses ORDER BY category');
    });

    // ============ License Operations ============
    if (licenseManager) {
        ipcMain.handle('license:check', async () => {
            return await licenseManager.checkLicense();
        });

        ipcMain.handle('license:activate', async (event, licenseKey) => {
            return await licenseManager.activateLicense(licenseKey);
        });

        ipcMain.handle('license:getHardwareID', async () => {
            return licenseManager.getHardwareIDForDisplay();
        });

        ipcMain.handle('license:getRawHardwareID', async () => {
            const { getHardwareID } = require('./hardware-id');
            return getHardwareID();
        });

        ipcMain.handle('license:deactivate', async () => {
            licenseManager.deactivate();
            return { success: true };
        });
    }

    // ============ Update Operations ============
    ipcMain.handle('update:check', async () => {
        try {
            const info = await UpdateService.checkForUpdates();
            return { success: true, ...info };
        } catch (error) {
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('update:download', async (event, downloadUrl) => {
        try {
            return await UpdateService.downloadUpdate(downloadUrl);
        } catch (error) {
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('update:cancel', async () => {
        try {
            return UpdateService.cancelDownload();
        } catch (error) {
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('update:install', async (event, installerPath) => {
        try {
            return UpdateService.installAndRestart(installerPath);
        } catch (error) {
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('update:getStatus', async () => {
        try {
            return UpdateService.getStatus();
        } catch (error) {
            return { success: false, error: error.message };
        }
    });

    console.log('✓ IPC handlers registered');
}

module.exports = { registerIpcHandlers };
