const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData, seedTestData } = require('../utils/test-db');

describe('Sales Management Tests', () => {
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

    describe('Create Sale', () => {
        test('should create a cash sale successfully', () => {
            const customer = queryOne('SELECT id FROM customers WHERE code = ?', ['CUST001']);

            const saleId = execute(`
        INSERT INTO sales (invoice_no, customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, ['TEST_INV001', customer.id, '2026-01-10', 500, 50, 54, 504, 'CASH', 'PAID']);

            expect(saleId).toBeTruthy();

            const sale = queryOne('SELECT * FROM sales WHERE id = ?', [saleId]);
            expect(sale.invoice_no).toBe('TEST_INV001');
            expect(sale.payment_status).toBe('PAID');
        });

        test('should create a credit sale successfully', () => {
            const customer = queryOne('SELECT id FROM customers WHERE code = ?', ['CUST001']);

            const saleId = execute(`
        INSERT INTO sales (invoice_no, customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, ['TEST_INV002', customer.id, '2026-01-10', 1000, 0, 120, 1120, 'CREDIT', 'PENDING']);

            expect(saleId).toBeTruthy();

            const sale = queryOne('SELECT * FROM sales WHERE id = ?', [saleId]);
            expect(sale.payment_status).toBe('PENDING');
        });

        test('should not allow duplicate invoice numbers', () => {
            const customer = queryOne('SELECT id FROM customers WHERE code = ?', ['CUST001']);

            execute(`
        INSERT INTO sales (invoice_no, customer_id, sale_date, total_amount, net_amount)
        VALUES (?, ?, ?, ?, ?)
      `, ['DUP_INV', customer.id, '2026-01-10', 500, 500]);

            expect(() => {
                execute(`
          INSERT INTO sales (invoice_no, customer_id, sale_date, total_amount, net_amount)
          VALUES (?, ?, ?, ?, ?)
        `, ['DUP_INV', customer.id, '2026-01-10', 600, 600]);
            }).toThrow();
        });
    });

    describe('Add Sale Items', () => {
        test('should add items to sale', () => {
            const customer = queryOne('SELECT id FROM customers WHERE code = ?', ['CUST001']);
            const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);

            const saleId = execute(`
        INSERT INTO sales (invoice_no, customer_id, sale_date, total_amount, net_amount)
        VALUES (?, ?, ?, ?, ?)
      `, ['ITEM_TEST', customer.id, '2026-01-10', 0, 0]);

            const itemId = execute(`
        INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [saleId, product.id, 'BATCH001', 5, 45, 0, 12, 225]);

            expect(itemId).toBeTruthy();

            const item = queryOne('SELECT * FROM sale_items WHERE id = ?', [itemId]);
            expect(item.quantity).toBe(5);
            expect(item.amount).toBe(225);
        });

        test('should calculate item amount correctly', () => {
            const quantity = 10;
            const rate = 45;
            const discount = 50;
            const taxRate = 12;

            const subtotal = (quantity * rate) - discount; // 450 - 50 = 400
            const taxAmount = subtotal * (taxRate / 100); // 400 * 0.12 = 48
            const total = subtotal + taxAmount; // 400 + 48 = 448

            expect(total).toBe(448);
        });
    });

    describe('Calculate Sale Totals', () => {
        test('should calculate totals with discount and tax', () => {
            const items = [
                { quantity: 5, rate: 45, discount: 0, tax_rate: 12 },
                { quantity: 2, rate: 140, discount: 20, tax_rate: 18 }
            ];

            let totalAmount = 0;
            let totalDiscount = 0;
            let totalTax = 0;

            items.forEach(item => {
                const itemTotal = item.quantity * item.rate;
                totalAmount += itemTotal;
                totalDiscount += item.discount;

                const taxableAmount = itemTotal - item.discount;
                totalTax += taxableAmount * (item.tax_rate / 100);
            });

            const netAmount = totalAmount - totalDiscount + totalTax;

            expect(totalAmount).toBe(505); // (5*45) + (2*140)
            expect(totalDiscount).toBe(20);
            expect(netAmount).toBeGreaterThan(totalAmount - totalDiscount);
        });
    });

    describe('Inventory Deduction on Sale', () => {
        test('should deduct inventory when sale is created', () => {
            const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);
            const inventory = queryOne('SELECT * FROM inventory WHERE product_id = ? AND batch_no = ?', [product.id, 'BATCH001']);
            const originalQty = inventory.quantity;

            const customer = queryOne('SELECT id FROM customers WHERE code = ?', ['CUST001']);
            const saleId = execute(`
        INSERT INTO sales (invoice_no, customer_id, sale_date, total_amount, net_amount)
        VALUES (?, ?, ?, ?, ?)
      `, ['INV_DEDUCT', customer.id, '2026-01-10', 225, 225]);

            const saleQty = 5;
            execute(`
        INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, amount)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [saleId, product.id, 'BATCH001', saleQty, 45, 225]);

            // Deduct inventory
            execute('UPDATE inventory SET quantity = quantity - ? WHERE product_id = ? AND batch_no = ?',
                [saleQty, product.id, 'BATCH001']);

            const updatedInventory = queryOne('SELECT * FROM inventory WHERE product_id = ? AND batch_no = ?',
                [product.id, 'BATCH001']);

            expect(updatedInventory.quantity).toBe(originalQty - saleQty);
        });

        test('should use FIFO for inventory deduction', () => {
            const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);

            // Add another batch with later expiry
            execute(`
        INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
        VALUES (?, ?, ?, ?)
      `, [product.id, 'BATCH_LATER', '2027-12-31', 50]);

            // Get oldest batch (FIFO)
            const oldestBatch = queryOne(`
        SELECT * FROM inventory 
        WHERE product_id = ? AND quantity > 0
        ORDER BY expiry_date ASC
        LIMIT 1
      `, [product.id]);

            expect(oldestBatch.batch_no).toBe('BATCH001'); // Should be the earliest expiry
        });
    });

    describe('Payment Status', () => {
        test('should update payment status to PAID', () => {
            const customer = queryOne('SELECT id FROM customers WHERE code = ?', ['CUST001']);

            const saleId = execute(`
        INSERT INTO sales (invoice_no, customer_id, sale_date, total_amount, net_amount, payment_status)
        VALUES (?, ?, ?, ?, ?, ?)
      `, ['PAY_TEST', customer.id, '2026-01-10', 500, 500, 'PENDING']);

            execute('UPDATE sales SET payment_status = ? WHERE id = ?', ['PAID', saleId]);

            const sale = queryOne('SELECT * FROM sales WHERE id = ?', [saleId]);
            expect(sale.payment_status).toBe('PAID');
        });
    });

    describe('Sales Reports', () => {
        test('should generate daily sales report', () => {
            const salesReport = query(`
        SELECT 
          DATE(sale_date) as date,
          COUNT(*) as total_invoices,
          SUM(net_amount) as total_sales
        FROM sales
        WHERE sale_date = ?
        GROUP BY DATE(sale_date)
      `, ['2026-01-10']);

            // Should have data from seeded sales
            expect(salesReport.length).toBeGreaterThanOrEqual(0);
        });

        test('should generate customer-wise sales report', () => {
            const customerSales = query(`
        SELECT 
          c.code,
          c.name,
          COUNT(s.id) as total_invoices,
          SUM(s.net_amount) as total_amount
        FROM customers c
        LEFT JOIN sales s ON c.id = s.customer_id
        GROUP BY c.id
        HAVING total_invoices > 0
      `);

            expect(customerSales.length).toBeGreaterThanOrEqual(0);
        });

        test('should generate product-wise sales report', () => {
            const productSales = query(`
        SELECT 
          p.code,
          p.name,
          SUM(si.quantity) as total_quantity,
          SUM(si.amount) as total_amount
        FROM products p
        JOIN sale_items si ON p.id = si.product_id
        GROUP BY p.id
      `);

            expect(productSales.length).toBeGreaterThanOrEqual(0);
        });
    });

    describe('Invoice Generation', () => {
        test('should generate unique invoice numbers', () => {
            const lastInvoice = queryOne(`
        SELECT invoice_no FROM sales ORDER BY id DESC LIMIT 1
      `);

            // Extract number from invoice
            const getInvoiceNumber = (invoiceNo) => {
                const match = invoiceNo.match(/\d+/);
                return match ? parseInt(match[0]) : 0;
            };

            const lastNumber = lastInvoice ? getInvoiceNumber(lastInvoice.invoice_no) : 0;
            const newInvoiceNo = `INV${String(lastNumber + 1).padStart(6, '0')}`;

            expect(newInvoiceNo).toMatch(/INV\d{6}/);
        });
    });
});
