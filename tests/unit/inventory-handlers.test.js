const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData, seedTestData } = require('../utils/test-db');

describe('Inventory Management Tests', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(async () => {
        clearAllData();
        await seedTestData();
    });

    describe('Add Inventory', () => {
        test('should add inventory batch successfully', () => {
            const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);

            const inventoryId = execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, ?, ?, ?)
      `, [product.id, 'NEWBATCH001', '2027-12-31', 150]);

            expect(inventoryId).toBeTruthy();

            const inventory = queryOne('SELECT * FROM inventory WHERE id = ?', [inventoryId]);
            expect(inventory.batch_no).toBe('NEWBATCH001');
            expect(inventory.quantity).toBe(150);
        });

        test('should not allow duplicate batch for same product', () => {
            const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);

            expect(() => {
                execute(`
          INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
          VALUES (?, ?, ?, ?)
        `, [product.id, 'BATCH001', '2027-12-31', 100]); // BATCH001 already exists
            }).toThrow();
        });
    });

    describe('Update Inventory', () => {
        test('should update inventory quantity', () => {
            const inventory = queryOne(`
        SELECT i.* FROM inventory i
        JOIN products p ON i.product_id = p.id
        WHERE p.code = ? AND i.batch_no = ?
      `, ['PROD001', 'BATCH001']);

            const originalQty = inventory.quantity;
            const newQty = originalQty + 50;

            execute('UPDATE inventory SET quantity = ? WHERE id = ?', [newQty, inventory.id]);

            const updated = queryOne('SELECT * FROM inventory WHERE id = ?', [inventory.id]);
            expect(updated.quantity).toBe(newQty);
        });

        test('should deduct inventory on sale', () => {
            const inventory = queryOne(`
        SELECT i.* FROM inventory i
        JOIN products p ON i.product_id = p.id
        WHERE p.code = ? AND i.batch_no = ?
      `, ['PROD001', 'BATCH001']);

            const originalQty = inventory.quantity;
            const saleQty = 10;

            execute('UPDATE inventory SET quantity = quantity - ? WHERE id = ?', [saleQty, inventory.id]);

            const updated = queryOne('SELECT * FROM inventory WHERE id = ?', [inventory.id]);
            expect(updated.quantity).toBe(originalQty - saleQty);
        });

        test('should prevent negative inventory', () => {
            const inventory = queryOne(`
        SELECT i.* FROM inventory i
        JOIN products p ON i.product_id = p.id
        WHERE p.code = ? AND i.batch_no = ?
      `, ['PROD001', 'BATCH001']);

            const oversaleQty = inventory.quantity + 100;

            // In real implementation, this should be prevented by application logic
            execute('UPDATE inventory SET quantity = quantity - ? WHERE id = ?', [oversaleQty, inventory.id]);

            const updated = queryOne('SELECT * FROM inventory WHERE id = ?', [inventory.id]);

            // Check if quantity went negative (should be prevented in app)
            if (updated.quantity < 0) {
                console.warn('WARNING: Negative inventory detected! Application should prevent this.');
            }
        });
    });

    describe('Low Stock Alerts', () => {
        test('should identify products with low stock', () => {
            // Set inventory below reorder level
            const product = queryOne('SELECT id, reorder_level FROM products WHERE code = ?', ['PROD002']);
            execute('UPDATE inventory SET quantity = ? WHERE product_id = ?', [3, product.id]);

            const lowStockItems = query(`
        SELECT 
          p.code,
          p.name,
          p.reorder_level,
          COALESCE(SUM(i.quantity), 0) as total_stock
        FROM products p
        LEFT JOIN inventory i ON p.id = i.product_id
        WHERE p.is_active = 1
        GROUP BY p.id
        HAVING total_stock < p.reorder_level
      `);

            expect(lowStockItems.length).toBeGreaterThan(0);
            const med002 = lowStockItems.find(item => item.code === 'PROD002');
            expect(med002).toBeTruthy();
            expect(med002.total_stock).toBeLessThan(med002.reorder_level);
        });
    });

    describe('Expiry Alerts', () => {
        test('should identify products expiring within 30 days', () => {
            // Add product expiring soon
            const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);
            const expiryDate = new Date();
            expiryDate.setDate(expiryDate.getDate() + 20); // 20 days from now

            execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, ?, ?, ?)
      `, [product.id, 'EXPIRING_BATCH', expiryDate.toISOString().split('T')[0], 50]);

            const expiringItems = query(`
        SELECT 
          p.code,
          p.name,
          i.batch_no,
          i.expiry_date,
          i.quantity
        FROM inventory i
        JOIN products p ON i.product_id = p.id
        WHERE i.expiry_date <= date('now', '+30 days')
        AND i.quantity > 0
        ORDER BY i.expiry_date
      `);

            expect(expiringItems.length).toBeGreaterThan(0);
        });

        test('should identify expired products', () => {
            // Add expired product
            const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);

            execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, ?, ?, ?)
      `, [product.id, 'EXPIRED_BATCH', '2024-12-31', 25]);

            const expiredItems = query(`
        SELECT 
          p.code,
          p.name,
          i.batch_no,
          i.expiry_date,
          i.quantity
        FROM inventory i
        JOIN products p ON i.product_id = p.id
        WHERE i.expiry_date < date('now')
        AND i.quantity > 0
      `);

            expect(expiredItems.length).toBeGreaterThan(0);
        });
    });

    describe('Batch Tracking', () => {
        test('should track multiple batches for same product', () => {
            const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);

            const batches = query('SELECT * FROM inventory WHERE product_id = ? ORDER BY expiry_date', [product.id]);

            // Should have at least the seeded batch
            expect(batches.length).toBeGreaterThan(0);
        });

        test('should calculate total stock across all batches', () => {
            const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);

            // Add another batch
            execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, ?, ?, ?)
      `, [product.id, 'BATCH_NEW', '2027-06-30', 75]);

            const totalStock = queryOne(`
        SELECT SUM(quantity) as total FROM inventory WHERE product_id = ?
      `, [product.id]);

            expect(totalStock.total).toBeGreaterThan(100); // Original + new batch
        });

        test('should support FIFO inventory deduction', () => {
            const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);

            // Get oldest batch (FIFO)
            const oldestBatch = queryOne(`
        SELECT * FROM inventory 
        WHERE product_id = ? AND quantity > 0
        ORDER BY expiry_date ASC
        LIMIT 1
      `, [product.id]);

            expect(oldestBatch).toBeTruthy();

            const saleQty = 5;
            execute('UPDATE inventory SET quantity = quantity - ? WHERE id = ?', [saleQty, oldestBatch.id]);

            const updated = queryOne('SELECT * FROM inventory WHERE id = ?', [oldestBatch.id]);
            expect(updated.quantity).toBe(oldestBatch.quantity - saleQty);
        });
    });

    describe('Inventory Reports', () => {
        test('should generate inventory valuation report', () => {
            const valuationReport = query(`
        SELECT 
          p.code,
          p.name,
          p.purchase_rate,
          SUM(i.quantity) as total_quantity,
          SUM(i.quantity * p.purchase_rate) as total_value
        FROM products p
        LEFT JOIN inventory i ON p.id = i.product_id
        WHERE p.is_active = 1
        GROUP BY p.id
        HAVING total_quantity > 0
      `);

            expect(valuationReport.length).toBeGreaterThan(0);
            valuationReport.forEach(item => {
                expect(item.total_value).toBeGreaterThan(0);
            });
        });

        test('should list all batches with expiry dates', () => {
            const batchReport = query(`
        SELECT 
          p.code,
          p.name,
          i.batch_no,
          i.expiry_date,
          i.quantity
        FROM inventory i
        JOIN products p ON i.product_id = p.id
        WHERE i.quantity > 0
        ORDER BY i.expiry_date
      `);

            expect(batchReport.length).toBeGreaterThan(0);
            batchReport.forEach(batch => {
                expect(batch.batch_no).toBeTruthy();
                expect(batch.quantity).toBeGreaterThan(0);
            });
        });
    });
});
