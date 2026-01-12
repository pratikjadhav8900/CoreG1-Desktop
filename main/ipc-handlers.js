const { dialog, app } = require('electron');
const { query, queryOne, execute, transaction } = require('./database');
const Store = require('electron-store');
const fs = require('fs');
const path = require('path');

const store = new Store();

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
            sql += ' AND (name LIKE ? OR code LIKE ?)';
            params.push(`%${filters.search}%`, `%${filters.search}%`);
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
        const result = execute(`
      INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level, barcode)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [data.code, data.name, data.category, data.manufacturer, data.unit, data.mrp, data.purchase_rate, data.sale_rate, data.gst_rate, data.reorder_level, data.barcode || null]);

        return { id: result.lastInsertRowid, ...data };
    });

    ipcMain.handle('products:update', async (event, id, data) => {
        execute(`
      UPDATE products 
      SET code = ?, name = ?, category = ?, manufacturer = ?, unit = ?, 
          mrp = ?, purchase_rate = ?, sale_rate = ?, gst_rate = ?, reorder_level = ?, barcode = ?
      WHERE id = ?
    `, [data.code, data.name, data.category, data.manufacturer, data.unit, data.mrp, data.purchase_rate, data.sale_rate, data.gst_rate, data.reorder_level, data.barcode || null, id]);

        return { id, ...data };
    });

    ipcMain.handle('products:delete', async (event, id) => {
        execute('DELETE FROM products WHERE id = ?', [id]);
        return { success: true };
    });

    ipcMain.handle('products:search', async (event, searchQuery) => {
        return query(`
      SELECT * FROM products 
      WHERE name LIKE ? OR code LIKE ? 
      LIMIT 20
    `, [`%${searchQuery}%`, `%${searchQuery}%`]);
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
        const sale = queryOne('SELECT * FROM sales WHERE id = ?', [id]);
        if (sale) {
            sale.items = query('SELECT * FROM sale_items WHERE sale_id = ?', [id]);
        }
        return sale;
    });

    ipcMain.handle('sales:create', async (event, data) => {
        return transaction(() => {
            // Determine payment tracking fields based on payment_type
            const paymentType = data.payment_type || 'CASH';
            const deliveryStatus = data.delivery_status || 'DELIVERED';
            const cashReceivedStatus = paymentType === 'CASH' ? 'RECEIVED' : 'PENDING';
            const cashReceivedDate = paymentType === 'CASH' ? data.sale_date : null;

            // Insert sale
            const saleResult = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, 
                           payment_mode, payment_status, payment_type, delivery_status, cash_received_status, cash_received_date)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [data.customer_id, data.sale_date, data.total_amount, data.discount, data.tax_amount,
            data.net_amount, data.payment_mode, data.payment_status, paymentType, deliveryStatus,
                cashReceivedStatus, cashReceivedDate]);

            const saleId = saleResult.lastInsertRowid;

            // Insert sale items and update inventory
            data.items.forEach(item => {
                execute(`
          INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [saleId, item.product_id, item.batch_no, item.quantity, item.rate, item.discount, item.tax_rate, item.amount]);

                // Update inventory
                execute(`
          UPDATE inventory 
          SET quantity = quantity - ? 
          WHERE product_id = ? AND batch_no = ?
        `, [item.quantity, item.product_id, item.batch_no]);
            });

            return { id: saleId, ...data };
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
        const today = new Date().toISOString().split('T')[0];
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
            // Insert payment entry
            const result = execute(`
        INSERT INTO payment_entries (sale_id, entry_type, amount, entry_date, cheque_no, cheque_date, bank_name, remarks)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [data.sale_id, data.entry_type, data.amount, data.entry_date,
            data.cheque_no || null, data.cheque_date || null, data.bank_name || null, data.remarks || null]);

            // Get total paid amount for this sale
            const totalPaid = queryOne(`
        SELECT COALESCE(SUM(amount), 0) as total
        FROM payment_entries
        WHERE sale_id = ?
      `, [data.sale_id]);

            // Get sale net amount
            const sale = queryOne('SELECT net_amount FROM sales WHERE id = ?', [data.sale_id]);

            // Update cash_received_status if fully paid
            if (totalPaid.total >= sale.net_amount) {
                execute(`
          UPDATE sales 
          SET cash_received_status = 'RECEIVED', cash_received_date = ?
          WHERE id = ?
        `, [data.entry_date, data.sale_id]);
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
        execute('DELETE FROM sales WHERE id = ?', [id]);
        return { success: true };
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
          `, [data.supplier_id, data.purchase_date, data.invoice_no, data.total_amount, data.discount, data.tax_amount, data.net_amount]);

                const purchaseId = purchaseResult.lastInsertRowid;
                console.log('Purchase created with ID:', purchaseId);

                // Insert purchase items and update inventory
                data.items.forEach((item, index) => {
                    console.log(`Processing item ${index + 1}:`, item);

                    execute(`
              INSERT INTO purchase_items (purchase_id, product_id, batch_no, expiry_date, quantity, rate, discount, tax_rate, amount)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [purchaseId, item.product_id, item.batch_no, item.expiry_date, item.quantity, item.rate, item.discount, item.tax_rate, item.amount]);

                    // Update or insert inventory
                    const existing = queryOne('SELECT * FROM inventory WHERE product_id = ? AND batch_no = ?', [item.product_id, item.batch_no]);
                    console.log('Existing inventory for product', item.product_id, 'batch', item.batch_no, ':', existing);

                    if (existing) {
                        console.log(`Updating inventory: adding ${item.quantity} to existing ${existing.quantity}`);
                        execute(`
                UPDATE inventory 
                SET quantity = quantity + ?, expiry_date = ?
                WHERE product_id = ? AND batch_no = ?
              `, [item.quantity, item.expiry_date, item.product_id, item.batch_no]);

                        // Verify the update
                        const updated = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [item.product_id, item.batch_no]);
                        console.log('Updated inventory quantity:', updated?.quantity);
                    } else {
                        console.log(`Creating new inventory entry with quantity ${item.quantity}`);
                        execute(`
                INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
                VALUES (?, ?, ?, ?)
              `, [item.product_id, item.batch_no, item.expiry_date, item.quantity]);
                    }
                });

                console.log('Purchase creation completed successfully');
                return { id: purchaseId, ...data };
            });
        } catch (error) {
            console.error('Purchase creation error:', error);
            if (error.message.includes('UNIQUE constraint failed: purchases.invoice_no')) {
                throw new Error(`Invoice number "${data.invoice_no}" already exists.`);
            }
            throw error;
        }
    });

    ipcMain.handle('purchases:getById', async (event, id) => {
        const purchase = queryOne('SELECT * FROM purchases WHERE id = ?', [id]);
        if (purchase) {
            purchase.items = query('SELECT * FROM purchase_items WHERE purchase_id = ?', [id]);
        }
        return purchase;
    });

    ipcMain.handle('purchases:update', async (event, id, data) => {
        return transaction(() => {
            execute(`
        UPDATE purchases 
        SET supplier_id = ?, purchase_date = ?, invoice_no = ?, 
            total_amount = ?, discount = ?, tax_amount = ?, net_amount = ?
        WHERE id = ?
      `, [data.supplier_id, data.purchase_date, data.invoice_no,
            data.total_amount, data.discount, data.tax_amount, data.net_amount, id]);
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
          SET quantity = quantity - ? 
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
        // Auto-generate supplier code
        const lastSupplier = queryOne('SELECT MAX(id) as maxId FROM suppliers');
        const nextId = (lastSupplier?.maxId || 0) + 1;
        const code = `SUPP${nextId.toString().padStart(4, '0')}`;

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
        // Auto-generate supplier code
        const lastSupplier = queryOne('SELECT MAX(id) as maxId FROM suppliers');
        const nextId = (lastSupplier?.maxId || 0) + 1;
        const code = `SUPP${nextId.toString().padStart(4, '0')}`;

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
            sql += ' AND (name LIKE ? OR phone LIKE ?)';
            params.push(`%${filters.search}%`, `%${filters.search}%`);
        }

        sql += ' ORDER BY name';
        return query(sql, params);
    });

    ipcMain.handle('customers:getById', async (event, id) => {
        return queryOne('SELECT * FROM customers WHERE id = ?', [id]);
    });

    ipcMain.handle('customers:create', async (event, data) => {
        const result = execute(`
      INSERT INTO customers (name, phone, email, address, city, gst_no, credit_limit, opening_balance)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [data.name, data.phone, data.email, data.address, data.city, data.gst_no, data.credit_limit, data.opening_balance]);

        return { id: result.lastInsertRowid, ...data };
    });

    ipcMain.handle('customers:update', async (event, id, data) => {
        execute(`
      UPDATE customers 
      SET name = ?, phone = ?, email = ?, address = ?, city = ?, gst_no = ?, credit_limit = ?
      WHERE id = ?
    `, [data.name, data.phone, data.email, data.address, data.city, data.gst_no, data.credit_limit, id]);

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
        // Auto-generate customer code
        const lastCustomer = queryOne('SELECT MAX(id) as maxId FROM customers');
        const nextId = (lastCustomer?.maxId || 0) + 1;
        const code = `CUST${nextId.toString().padStart(4, '0')}`;

        const result = execute(`
      INSERT INTO customers (code, name, phone, address, gst_no, credit_limit, opening_balance)
      VALUES (?, ?, ?, ?, ?, 0, 0)
    `, [code, data.name, data.phone || null, data.address || null, data.gst_no || null]);

        return { id: result.lastInsertRowid, code, ...data };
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
        return query(`
      SELECT p.*, COALESCE(SUM(i.quantity), 0) as total_stock
      FROM products p
      LEFT JOIN inventory i ON p.id = i.product_id
      GROUP BY p.id
      HAVING total_stock < p.reorder_level
      ORDER BY total_stock
    `);
    });

    ipcMain.handle('inventory:getExpiring', async (event, days = 30) => {
        return query(`
      SELECT i.*, p.name as product_name, p.code as product_code
      FROM inventory i
      JOIN products p ON i.product_id = p.id
      WHERE i.expiry_date <= date('now', '+' || ? || ' days')
      ORDER BY i.expiry_date
    `, [days]);
    });

    // ============ Reports ============
    ipcMain.handle('reports:sales', async (event, filters) => {
        let sql = `
            SELECT s.*, c.name as customer_name,
            (SELECT COUNT(*) FROM sale_items si WHERE si.sale_id = s.id) as item_count
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.sale_date BETWEEN ? AND ?
            ORDER BY s.sale_date DESC
        `;
        return query(sql, [filters.startDate, filters.endDate]);
    });

    ipcMain.handle('reports:purchases', async (event, filters) => {
        let sql = `
            SELECT p.*, s.name as supplier_name,
            (SELECT COUNT(*) FROM purchase_items pi WHERE pi.purchase_id = p.id) as item_count
            FROM purchases p
            LEFT JOIN suppliers s ON p.supplier_id = s.id
            WHERE p.purchase_date BETWEEN ? AND ?
            ORDER BY p.purchase_date DESC
        `;
        return query(sql, [filters.startDate, filters.endDate]);
    });

    ipcMain.handle('reports:inventory', async () => {
        let sql = `
            SELECT i.*, p.name as product_name, p.code as product_code, p.mrp, p.sale_rate
            FROM inventory i
            JOIN products p ON i.product_id = p.id
            ORDER BY p.name ASC
        `;
        return query(sql);
    });

    ipcMain.handle('reports:gst', async (event, filters) => {
        // GST report from sales
        let sql = `
            SELECT si.tax_rate, 
            SUM(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate))) as taxable_amount,
            SUM(si.amount * si.tax_rate / (100 + si.tax_rate)) as tax_total
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            WHERE s.sale_date BETWEEN ? AND ?
            GROUP BY si.tax_rate
        `;
        return query(sql, [filters.startDate, filters.endDate]);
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

        return {
            sales: sales.total_sales,
            taxableSales: sales.total_taxable,
            purchases: purchases.total_purchases,
            grossProfit: sales.total_sales - purchases.total_purchases
        };
    });

    ipcMain.handle('reports:exportPDF', async (event, reportType, data) => {
        try {
            const { BrowserWindow } = require('electron');
            const settings = store.store;

            // Generate HTML based on report type
            let title = reportType.charAt(0).toUpperCase() + reportType.slice(1) + ' Report';
            let headers = [];
            let rows = [];

            if (reportType === 'sales') {
                headers = ['Invoice No', 'Date', 'Customer', 'Items', 'Amount'];
                rows = data.map(item => [
                    item.id, item.sale_date, item.customer_name || 'Walk-in',
                    item.item_count, `₹${item.net_amount.toFixed(2)}`
                ]);
            } else if (reportType === 'purchases') {
                headers = ['Invoice No', 'Date', 'Supplier', 'Items', 'Amount'];
                rows = data.map(item => [
                    item.invoice_no, item.purchase_date, item.supplier_name || 'Generic',
                    item.item_count, `₹${item.net_amount.toFixed(2)}`
                ]);
            } else if (reportType === 'inventory') {
                headers = ['Code', 'Product', 'Batch', 'Expiry', 'Qty', 'MRP'];
                rows = data.map(item => [
                    item.product_code, item.product_name, item.batch_no,
                    item.expiry_date, item.quantity, `₹${item.mrp.toFixed(2)}`
                ]);
            } else if (reportType === 'gst') {
                headers = ['Tax Rate (%)', 'Taxable Amount', 'Tax Total'];
                rows = data.map(item => [
                    `${item.tax_rate}%`, `₹${item.taxable_amount.toFixed(2)}`, `₹${item.tax_total.toFixed(2)}`
                ]);
            } else if (reportType === 'profitLoss') {
                headers = ['Metric', 'Value'];
                rows = [
                    ['Total Sales', `₹${data.sales.toFixed(2)}`],
                    ['Taxable Sales', `₹${data.taxableSales.toFixed(2)}`],
                    ['Total Purchases', `₹${data.purchases.toFixed(2)}`],
                    ['Gross Profit', `₹${data.grossProfit.toFixed(2)}`]
                ];
            }

            const headerHtml = headers.map(h => `<th>${h}</th>`).join('');
            const bodyHtml = rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('');

            const html = `
                <html>
                <head>
                    <style>
                        body { font-family: sans-serif; padding: 20px; color: #333; }
                        h1 { color: #1e293b; border-bottom: 2px solid #3b82f6; padding-bottom: 10px; }
                        .header-info { margin-bottom: 20px; font-size: 14px; }
                        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                        th, td { border: 1px solid #e2e8f0; padding: 10px; text-align: left; font-size: 12px; }
                        th { background-color: #f8fafc; font-weight: bold; }
                        .footer { margin-top: 30px; font-size: 10px; color: #64748b; text-align: center; }
                    </style>
                </head>
                <body>
                    <h1>${title}</h1>
                    <div class="header-info">
                        <p><strong>Store:</strong> ${settings.company_name || 'CoreG1 Pharmacy'}</p>
                        <p><strong>Generated on:</strong> ${new Date().toLocaleString()}</p>
                    </div>
                    <table>
                        <thead><tr>${headerHtml}</tr></thead>
                        <tbody>${bodyHtml}</tbody>
                    </table>
                    <div class="footer">Generated by CoreG1 Management System</div>
                </body>
                </html>
            `;

            const printWindow = new BrowserWindow({ show: false });
            await printWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));

            const pdfOptions = { marginsType: 1, printBackground: true, printSelectionOnly: false, landscape: false };
            const pdfData = await printWindow.webContents.printToPDF(pdfOptions);

            const result = await dialog.showSaveDialog({
                title: 'Save PDF Report',
                defaultPath: `${reportType}_report_${Date.now()}.pdf`,
                filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
            });

            if (!result.canceled && result.filePath) {
                fs.writeFileSync(result.filePath, pdfData);
                printWindow.close();
                return { success: true, path: result.filePath };
            }

            printWindow.close();
            return { success: false };
        } catch (error) {
            console.error('PDF Export failed:', error);
            throw error;
        }
    });

    ipcMain.handle('reports:exportExcel', async (event, reportType, data) => {
        try {
            // Since no Excel lib, generate a clean CSV
            let csv = '';
            let headers = [];

            if (reportType === 'sales') {
                headers = ['Invoice ID', 'Date', 'Customer', 'Net Amount'];
                csv = headers.join(',') + '\n';
                data.forEach(item => {
                    csv += `${item.id},${item.sale_date},"${item.customer_name || 'Walk-in'}",${item.net_amount}\n`;
                });
            } else if (reportType === 'purchases') {
                headers = ['Invoice No', 'Date', 'Supplier', 'Net Amount'];
                csv = headers.join(',') + '\n';
                data.forEach(item => {
                    csv += `"${item.invoice_no}",${item.purchase_date},"${item.supplier_name || 'Generic'}",${item.net_amount}\n`;
                });
            } else if (reportType === 'inventory') {
                headers = ['Code', 'Product', 'Batch', 'Expiry', 'Qty', 'MRP', 'Rate'];
                csv = headers.join(',') + '\n';
                data.forEach(item => {
                    csv += `"${item.product_code}","${item.product_name}","${item.batch_no}",${item.expiry_date},${item.quantity},${item.mrp},${item.sale_rate}\n`;
                });
            } else if (reportType === 'gst') {
                headers = ['Tax Rate', 'Taxable Amount', 'Tax Total'];
                csv = headers.join(',') + '\n';
                data.forEach(item => {
                    csv += `${item.tax_rate},${item.taxable_amount},${item.tax_total}\n`;
                });
            } else if (reportType === 'profitLoss') {
                headers = ['Metric', 'Value'];
                csv = headers.join(',') + '\n';
                csv += `Total Sales,${data.sales}\n`;
                csv += `Taxable Sales,${data.taxableSales}\n`;
                csv += `Total Purchases,${data.purchases}\n`;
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
        const today = new Date().toISOString().split('T')[0];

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

        const monthSales = queryOne(`
      SELECT COALESCE(SUM(net_amount), 0) as total
      FROM sales
      WHERE strftime('%Y-%m', sale_date) = strftime('%Y-%m', 'now')
    `);

        const lowStock = query(`
      SELECT COUNT(*) as count
      FROM (
        SELECT p.id
        FROM products p
        LEFT JOIN inventory i ON p.id = i.product_id
        GROUP BY p.id
        HAVING COALESCE(SUM(i.quantity), 0) < p.reorder_level
      )
    `)[0];

        const expiringSoon = query(`
      SELECT COUNT(*) as count
      FROM inventory
      WHERE expiry_date <= date('now', '+30 days')
    `)[0];

        return {
            todaySales: todaySales.total,
            todayCredit: todayCredit.total,
            monthSales: monthSales.total,
            lowStockCount: lowStock.count,
            expiringCount: expiringSoon.count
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
                SELECT si.*, p.name as product_name 
                FROM sale_items si
                JOIN products p ON si.product_id = p.id
                WHERE si.sale_id = ?
            `, [saleId]);

            let customer = { name: 'Walk-in Customer', phone: '' };
            if (sale.customer_id) {
                const c = queryOne('SELECT * FROM customers WHERE id = ?', [sale.customer_id]);
                if (c) customer = c;
            }

            const settings = store.store;

            // Load HTML template
            const templatePath = path.join(__dirname, 'invoice.html');
            let html = fs.readFileSync(templatePath, 'utf8');

            // Replace placeholders
            html = html.replace('{{COMPANY_NAME}}', settings.company_name || 'Medical Store');
            html = html.replace('{{COMPANY_ADDRESS}}', settings.company_address || '');
            html = html.replace('{{COMPANY_PHONE}}', settings.company_phone || '');

            const gstLine = settings.company_gst ? `<p>GSTIN: ${settings.company_gst}</p>` : '';
            html = html.replace('{{COMPANY_GST_LINE}}', gstLine);

            const invoicePrefix = settings.invoice_prefix || 'INV';
            html = html.replace('{{INVOICE_NO}}', `${invoicePrefix}-${sale.id.toString().padStart(6, '0')}`);
            html = html.replace('{{DATE}}', sale.sale_date);

            html = html.replace('{{CUSTOMER_NAME}}', customer.name);
            const customerPhoneLine = customer.phone ? `<p>Phone: ${customer.phone}</p>` : '';
            html = html.replace('{{CUSTOMER_PHONE_LINE}}', customerPhoneLine);

            // Generate rows
            const rows = items.map(item => `
                <tr>
                    <td>${item.product_name}</td>
                    <td>${item.batch_no}</td>
                    <td class="text-right">${item.quantity}</td>
                    <td class="text-right">${item.rate.toFixed(2)}</td>
                    <td class="text-right">${item.discount}%</td>
                    <td class="text-right">${item.tax_rate}%</td>
                    <td class="text-right">${item.amount.toFixed(2)}</td>
                </tr>
            `).join('');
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
            const fileName = `avatar_${Date.now()}${ext}`;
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

        ipcMain.handle('license:deactivate', async () => {
            licenseManager.deactivate();
            return { success: true };
        });
    }

    console.log('✓ IPC handlers registered');
}

module.exports = { registerIpcHandlers };
