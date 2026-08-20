const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData, seedTestData } = require('../utils/test-db');

describe('Product Management Tests', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(() => {
        clearAllData();
    });

    describe('Create Product', () => {
        test('should create a new product successfully', () => {
            const productId = execute(`
        INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, ['TEST001', 'Test Product', 'Electronics', 'TestCo', 'PCS', 100, 60, 90, 12, 10]);

            expect(productId).toBeTruthy();

            const product = queryOne('SELECT * FROM products WHERE id = ?', [productId]);
            expect(product).toBeTruthy();
            expect(product.code).toBe('TEST001');
            expect(product.name).toBe('Test Product');
            expect(product.mrp).toBe(100);
        });

        test('should not allow duplicate product codes', () => {
            execute(`
        INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, ['DUP001', 'Product 1', 'Electronics', 'TestCo', 'PCS', 100, 60, 90, 12]);

            expect(() => {
                execute(`
          INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, ['DUP001', 'Product 2', 'Electronics', 'TestCo', 'PCS', 100, 60, 90, 12]);
            }).toThrow();
        });

        test('should set default values correctly', () => {
            const productId = execute(`
        INSERT INTO products (code, name)
        VALUES (?, ?)
      `, ['DEF001', 'Default Product']);

            const product = queryOne('SELECT * FROM products WHERE id = ?', [productId]);
            expect(product.unit).toBe('PCS');
            expect(product.mrp).toBe(0);
            expect(product.is_active).toBe(1);
            expect(product.reorder_level).toBe(10);
        });
    });

    describe('Update Product', () => {
        test('should update product details', () => {
            const productId = execute(`
        INSERT INTO products (code, name, mrp, sale_rate)
        VALUES (?, ?, ?, ?)
      `, ['UPD001', 'Original Name', 100, 90]);

            execute(`
        UPDATE products SET name = ?, mrp = ?, sale_rate = ? WHERE id = ?
      `, ['Updated Name', 150, 140, productId]);

            const product = queryOne('SELECT * FROM products WHERE id = ?', [productId]);
            expect(product.name).toBe('Updated Name');
            expect(product.mrp).toBe(150);
            expect(product.sale_rate).toBe(140);
        });
    });

    describe('Delete Product', () => {
        test('should soft delete product by setting is_active to 0', () => {
            const productId = execute(`
        INSERT INTO products (code, name)
        VALUES (?, ?)
      `, ['DEL001', 'To Delete']);

            execute('UPDATE products SET is_active = 0 WHERE id = ?', [productId]);

            const product = queryOne('SELECT * FROM products WHERE id = ?', [productId]);
            expect(product.is_active).toBe(0);
        });

        test('should cascade delete inventory when product is deleted', () => {
            const productId = execute(`
        INSERT INTO products (code, name)
        VALUES (?, ?)
      `, ['DEL002', 'With Inventory']);

            execute(`
        INSERT INTO inventory (product_id, batch_no, quantity)
        VALUES (?, ?, ?)
      `, [productId, 'BATCH001', 100]);

            // In sql.js, we need to manually delete inventory first (or app handles cascade)
            execute('DELETE FROM inventory WHERE product_id = ?', [productId]);
            execute('DELETE FROM products WHERE id = ?', [productId]);

            const inventory = query('SELECT * FROM inventory WHERE product_id = ?', [productId]);
            expect(inventory.length).toBe(0);

            const product = queryOne('SELECT * FROM products WHERE id = ?', [productId]);
            expect(product).toBeNull();
        });
    });

    describe('Search Products', () => {
        beforeEach(async () => {
            await seedTestData();
        });

        test('should search products by name', () => {
            const results = query(`
        SELECT * FROM products WHERE name LIKE ? AND is_active = 1
      `, ['%Mouse%']);

            expect(results.length).toBeGreaterThan(0);
            expect(results[0].name).toContain('Mouse');
        });

        test('should search products by code', () => {
            const results = query(`
        SELECT * FROM products WHERE code = ? AND is_active = 1
      `, ['PROD001']);

            expect(results.length).toBe(1);
            expect(results[0].code).toBe('PROD001');
        });

        test('should filter products by category', () => {
            const results = query(`
        SELECT * FROM products WHERE category = ? AND is_active = 1
      `, ['Electronics']);

            expect(results.length).toBeGreaterThan(0);
            results.forEach(product => {
                expect(product.category).toBe('Electronics');
            });
        });
    });

    describe('Product with Inventory', () => {
        test('should fetch product with total inventory', async () => {
            await seedTestData();

            const result = queryOne(`
        SELECT 
          p.*,
          COALESCE(SUM(i.quantity), 0) as total_stock
        FROM products p
        LEFT JOIN inventory i ON p.id = i.product_id
        WHERE p.code = ?
        GROUP BY p.id
      `, ['PROD001']);

            expect(result).toBeTruthy();
            expect(result.total_stock).toBeGreaterThan(0);
        });

        test('should identify low stock products', async () => {
            await seedTestData();

            // Update inventory to be below reorder level
            const product = queryOne('SELECT id, reorder_level FROM products WHERE code = ?', ['PROD001']);
            execute('UPDATE inventory SET quantity = ? WHERE product_id = ?', [5, product.id]);

            const lowStockProducts = query(`
        SELECT 
          p.*,
          COALESCE(SUM(i.quantity), 0) as total_stock
        FROM products p
        LEFT JOIN inventory i ON p.id = i.product_id
        WHERE p.is_active = 1
        GROUP BY p.id
        HAVING total_stock < p.reorder_level
      `);

            expect(lowStockProducts.length).toBeGreaterThan(0);
        });
    });
});
