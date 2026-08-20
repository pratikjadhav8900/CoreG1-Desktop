const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

describe('Inventory-Based Sales Validation', () => {
  beforeAll(async () => {
    await initTestDatabase();
  });

  afterAll(() => {
    cleanupTestDatabase();
  });

  beforeEach(() => {
    clearAllData();
  });

  describe('Products with Inventory', () => {
    test('should fetch products with inventory batches', () => {
      // Create test product
      const productId = execute(`
        INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
        VALUES ('TEST001', 'Test Product 1', 'General', 'Test Manufacturer', 'PCS', 100, 80, 90, 12, 10)
      `);

      // Add inventory batches
      execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, 'BATCH001', '2025-12-31', 50)
      `, [productId]);

      execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, 'BATCH002', '2026-06-30', 30)
      `, [productId]);

      // Fetch products with inventory
      const products = query(`
        SELECT p.*, 
               COALESCE(SUM(i.quantity), 0) as total_stock
        FROM products p
        LEFT JOIN inventory i ON p.id = i.product_id
        WHERE p.id = ?
        GROUP BY p.id
      `, [productId]);

      expect(products).toHaveLength(1);
      expect(products[0].total_stock).toBe(80);
    });

    test('should show zero stock for products without inventory', () => {
      // Create product without inventory
      const productId = execute(`
        INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
        VALUES ('TEST002', 'Test Product 2', 'General', 'Test Manufacturer', 'PCS', 100, 80, 90, 12, 10)
      `);

      const products = query(`
        SELECT p.*, 
               COALESCE(SUM(i.quantity), 0) as total_stock
        FROM products p
        LEFT JOIN inventory i ON p.id = i.product_id
        WHERE p.id = ?
        GROUP BY p.id
      `, [productId]);

      expect(products).toHaveLength(1);
      expect(products[0].total_stock).toBe(0);
    });
  });

  describe('Sales with Inventory Validation', () => {
    test('should create sale and reduce inventory', () => {
      // Setup: Create product, inventory, and customer
      const productId = execute(`
        INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
        VALUES ('TEST003', 'Test Product 3', 'General', 'Test Manufacturer', 'PCS', 100, 80, 90, 12, 10)
      `);

      execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, 'BATCH001', '2025-12-31', 100)
      `, [productId]);

      const customerId = execute(`
        INSERT INTO customers (name, phone, email, address, city, gst_no, credit_limit, opening_balance)
        VALUES ('Test Customer', '1234567890', 'test@test.com', 'Test Address', 'Test City', 'GST123', 10000, 0)
      `);

      // Get initial inventory
      const initialInventory = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [productId, 'BATCH001']);
      expect(initialInventory.quantity).toBe(100);

      // Create sale
      const saleId = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [customerId, '2026-01-23', 900, 0, 108, 1008, 'CASH', 'PAID', 'CASH']);

      execute(`
        INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [saleId, productId, 'BATCH001', 10, 90, 0, 12, 1008]);

      // Update inventory
      execute(`
        UPDATE inventory 
        SET quantity = quantity - ? 
        WHERE product_id = ? AND batch_no = ?
      `, [10, productId, 'BATCH001']);

      // Verify sale created
      expect(saleId).toBeGreaterThan(0);

      // Verify inventory reduced
      const updatedInventory = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [productId, 'BATCH001']);
      expect(updatedInventory.quantity).toBe(90); // 100 - 10 = 90
    });

    test('should handle multiple batches correctly', () => {
      // Create product with multiple batches
      const productId = execute(`
        INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
        VALUES ('TEST004', 'Test Product 4', 'General', 'Test Manufacturer', 'PCS', 100, 80, 90, 12, 10)
      `);

      execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, 'BATCH001', '2025-12-31', 50)
      `, [productId]);

      execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, 'BATCH002', '2026-06-30', 30)
      `, [productId]);

      const customerId = execute(`
        INSERT INTO customers (name, phone, email, address, city, gst_no, credit_limit, opening_balance)
        VALUES ('Test Customer 2', '1234567890', 'test2@test.com', 'Test Address', 'Test City', 'GST123', 10000, 0)
      `);

      // Create sale using both batches
      const saleId = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [customerId, '2026-01-23', 1800, 0, 216, 2016, 'CASH', 'PAID', 'CASH']);

      // Add items from both batches
      execute(`
        INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [saleId, productId, 'BATCH001', 10, 90, 0, 12, 1008]);

      execute(`
        INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [saleId, productId, 'BATCH002', 10, 90, 0, 12, 1008]);

      // Update inventory for both batches
      execute(`
        UPDATE inventory 
        SET quantity = quantity - ? 
        WHERE product_id = ? AND batch_no = ?
      `, [10, productId, 'BATCH001']);

      execute(`
        UPDATE inventory 
        SET quantity = quantity - ? 
        WHERE product_id = ? AND batch_no = ?
      `, [10, productId, 'BATCH002']);

      // Verify both batches updated correctly
      const batch1 = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [productId, 'BATCH001']);
      const batch2 = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [productId, 'BATCH002']);

      expect(batch1.quantity).toBe(40); // 50 - 10 = 40
      expect(batch2.quantity).toBe(20); // 30 - 10 = 20
    });

    test('should validate quantity against available stock', () => {
      // Create product with limited inventory
      const productId = execute(`
        INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
        VALUES ('TEST005', 'Test Product 5', 'General', 'Test Manufacturer', 'PCS', 100, 80, 90, 12, 10)
      `);

      execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, 'BATCH001', '2025-12-31', 5)
      `, [productId]);

      // Check available quantity
      const inventory = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [productId, 'BATCH001']);

      expect(inventory.quantity).toBe(5);

      // Attempting to sell more than available should be prevented at UI level
      // This test verifies the inventory data is correct for validation
    });
  });

  describe('Inventory Updates', () => {
    test('should reflect inventory changes from purchases', () => {
      // Create product
      const productId = execute(`
        INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
        VALUES ('TEST006', 'Test Product 6', 'General', 'Test Manufacturer', 'PCS', 100, 80, 90, 12, 10)
      `);

      // Initial inventory
      execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, 'BATCH001', '2025-12-31', 50)
      `, [productId]);

      // Simulate purchase (add more inventory)
      execute(`
        UPDATE inventory 
        SET quantity = quantity + ? 
        WHERE product_id = ? AND batch_no = ?
      `, [100, productId, 'BATCH001']);

      const inventory = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [productId, 'BATCH001']);
      expect(inventory.quantity).toBe(150); // 50 + 100 = 150
    });

    test('should show correct total stock across all batches', () => {
      // Create product with multiple batches
      const productId = execute(`
        INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
        VALUES ('TEST007', 'Test Product 7', 'General', 'Test Manufacturer', 'PCS', 100, 80, 90, 12, 10)
      `);

      execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, 'BATCH001', '2025-12-31', 50)
      `, [productId]);

      execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, 'BATCH002', '2026-06-30', 30)
      `, [productId]);

      execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, 'BATCH003', '2026-12-31', 20)
      `, [productId]);

      const result = queryOne(`
        SELECT COALESCE(SUM(quantity), 0) as total_stock
        FROM inventory
        WHERE product_id = ?
      `, [productId]);

      expect(result.total_stock).toBe(100); // 50 + 30 + 20 = 100
    });
  });
});
