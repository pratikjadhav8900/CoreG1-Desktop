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
      SELECT s.*, c.name as customer_name 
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
            // Insert sale
            const saleResult = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [data.customer_id, data.sale_date, data.total_amount, data.discount, data.tax_amount, data.net_amount, data.payment_mode, data.payment_status]);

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
        return transaction(() => {
            // Insert purchase
            const purchaseResult = execute(`
        INSERT INTO purchases (supplier_id, purchase_date, invoice_no, total_amount, discount, tax_amount, net_amount)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [data.supplier_id, data.purchase_date, data.invoice_no, data.total_amount, data.discount, data.tax_amount, data.net_amount]);

            const purchaseId = purchaseResult.lastInsertRowid;

            // Insert purchase items and update inventory
            data.items.forEach(item => {
                execute(`
          INSERT INTO purchase_items (purchase_id, product_id, batch_no, expiry_date, quantity, rate, discount, tax_rate, amount)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [purchaseId, item.product_id, item.batch_no, item.expiry_date, item.quantity, item.rate, item.discount, item.tax_rate, item.amount]);

                // Update or insert inventory
                const existing = queryOne('SELECT * FROM inventory WHERE product_id = ? AND batch_no = ?', [item.product_id, item.batch_no]);

                if (existing) {
                    execute(`
            UPDATE inventory 
            SET quantity = quantity + ?, expiry_date = ?
            WHERE product_id = ? AND batch_no = ?
          `, [item.quantity, item.expiry_date, item.product_id, item.batch_no]);
                } else {
                    execute(`
            INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
            VALUES (?, ?, ?, ?)
          `, [item.product_id, item.batch_no, item.expiry_date, item.quantity]);
                }
            });

            return { id: purchaseId, ...data };
        });
    });

    // ============ Customers ============
    ipcMain.handle('customers:getAll', async (event, filters = {}) => {
        let sql = 'SELECT * FROM customers WHERE 1=1';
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

    ipcMain.handle('customers:getLedger', async (event, id) => {
        return query(`
      SELECT * FROM ledger 
      WHERE customer_id = ? 
      ORDER BY transaction_date DESC
    `, [id]);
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

    // ============ Dashboard ============
    ipcMain.handle('dashboard:getStats', async () => {
        const today = new Date().toISOString().split('T')[0];

        const todaySales = queryOne(`
      SELECT COALESCE(SUM(net_amount), 0) as total
      FROM sales
      WHERE DATE(sale_date) = ?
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
            monthSales: monthSales.total,
            lowStockCount: lowStock.count,
            expiringCount: expiringSoon.count
        };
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

            const settings = store.store; // Get all settings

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
                width: 800,
                height: 600,
                webPreferences: {
                    nodeIntegration: true // Allow loading local content
                }
            });

            // Load content
            printWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));

            // Wait for content to load then print
            printWindow.webContents.on('did-finish-load', () => {
                printWindow.webContents.print({ silent: false, printBackground: true }, (success, errorType) => {
                    if (!success) console.error("Print failed:", errorType);
                    printWindow.close();
                });
            });

            return { success: true };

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
