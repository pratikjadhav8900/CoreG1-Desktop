const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

describe('GST and Tax Reports', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(() => {
        clearAllData();
    });

    describe('GSTR-1 Report', () => {
        test('should classify B2B transactions correctly', () => {
            // Create customer with GST number
            const customerId = execute(`
        INSERT INTO customers (name, phone, gst_no, state)
        VALUES ('Test Company', '1234567890', '27AABCU9603R1ZM', 'Maharashtra')
      `);

            const productId = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate, hsn_code, uqc)
        VALUES ('PROD001', 'Product 1', 100, 12, '84716099', 'NOS')
      `);

            // Create sale
            const saleId = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type)
        VALUES (?, '2026-01-15', 1000, 0, 120, 1120, 'CASH', 'PAID', 'CASH')
      `, [customerId]);

            execute(`
        INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount)
        VALUES (?, ?, 10, 100, 0, 12, 1120)
      `, [saleId, productId]);

            // Fetch B2B transactions
            const b2b = query(`
        SELECT s.id, c.name, c.gst_no
        FROM sales s
        LEFT JOIN customers c ON s.customer_id = c.id
        WHERE s.sale_date BETWEEN '2026-01-01' AND '2026-01-31'
        AND c.gst_no IS NOT NULL AND c.gst_no != ''
      `);

            expect(b2b).toHaveLength(1);
            expect(b2b[0].gst_no).toBe('27AABCU9603R1ZM');
        });

        test('should classify B2C transactions correctly', () => {
            // Create customer without GST number
            const customerId = execute(`
        INSERT INTO customers (name, phone, state)
        VALUES ('Walk-in Customer', '9876543210', 'Maharashtra')
      `);

            const productId = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate)
        VALUES ('PROD002', 'Product 2', 50, 5)
      `);

            const saleId = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type)
        VALUES (?, '2026-01-15', 500, 0, 25, 525, 'CASH', 'PAID', 'CASH')
      `, [customerId]);

            execute(`
        INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount)
        VALUES (?, ?, 10, 50, 0, 5, 525)
      `, [saleId, productId]);

            // Fetch B2C transactions
            const b2c = query(`
        SELECT s.id, c.name
        FROM sales s
        LEFT JOIN customers c ON s.customer_id = c.id
        WHERE s.sale_date BETWEEN '2026-01-01' AND '2026-01-31'
        AND (c.gst_no IS NULL OR c.gst_no = '')
      `);

            expect(b2c).toHaveLength(1);
            expect(b2c[0].name).toBe('Walk-in Customer');
        });

        test('should separate B2C large invoices (> 2.5 lakh)', () => {
            const customerId = execute(`
        INSERT INTO customers (name, phone)
        VALUES ('Large Customer', '9876543210')
      `);

            const productId = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate)
        VALUES ('PROD003', 'Expensive Product', 25000, 18)
      `);

            const saleId = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type)
        VALUES (?, '2026-01-15', 250000, 0, 45000, 295000, 'CASH', 'PAID', 'CASH')
      `, [customerId]);

            execute(`
        INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount)
        VALUES (?, ?, 10, 25000, 0, 18, 295000)
      `, [saleId, productId]);

            // Fetch B2C large invoices
            const b2cLarge = query(`
        SELECT s.id, s.net_amount
        FROM sales s
        LEFT JOIN customers c ON s.customer_id = c.id
        WHERE s.sale_date BETWEEN '2026-01-01' AND '2026-01-31'
        AND (c.gst_no IS NULL OR c.gst_no = '')
        AND s.net_amount > 250000
      `);

            expect(b2cLarge).toHaveLength(1);
            expect(b2cLarge[0].net_amount).toBe(295000);
        });
    });

    describe('Tax Calculations', () => {
        test('should calculate CGST and SGST correctly (50-50 split)', () => {
            const productId = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate)
        VALUES ('PROD004', 'Product 4', 100, 12)
      `);

            const customerId = execute(`
        INSERT INTO customers (name, phone)
        VALUES ('Test Customer', '1234567890')
      `);

            const saleId = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type)
        VALUES (?, '2026-01-15', 1000, 0, 120, 1120, 'CASH', 'PAID', 'CASH')
      `, [customerId]);

            execute(`
        INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount)
        VALUES (?, ?, 10, 100, 0, 12, 1120)
      `, [saleId, productId]);

            // Calculate tax breakdown
            const taxCalc = queryOne(`
        SELECT 
          ROUND(amount - (amount * tax_rate / (100 + tax_rate)), 2) as taxable_value,
          ROUND((amount * tax_rate / (100 + tax_rate)) / 2, 2) as cgst,
          ROUND((amount * tax_rate / (100 + tax_rate)) / 2, 2) as sgst,
          ROUND(amount * tax_rate / (100 + tax_rate), 2) as total_tax
        FROM sale_items
        WHERE sale_id = ?
      `, [saleId]);

            expect(taxCalc.taxable_value).toBe(1000);
            expect(taxCalc.cgst).toBe(60); // 6% of 1000
            expect(taxCalc.sgst).toBe(60); // 6% of 1000
            expect(taxCalc.total_tax).toBe(120); // 12% of 1000
        });

        test('should handle different tax rates correctly', () => {
            const customerId = execute(`
        INSERT INTO customers (name, phone)
        VALUES ('Multi-rate Customer', '1234567890')
      `);

            const product1 = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate)
        VALUES ('PROD005', 'Product 5%', 100, 5)
      `);

            const product2 = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate)
        VALUES ('PROD006', 'Product 12%', 100, 12)
      `);

            const product3 = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate)
        VALUES ('PROD007', 'Product 18%', 100, 18)
      `);

            const saleId = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type)
        VALUES (?, '2026-01-15', 3000, 0, 350, 3350, 'CASH', 'PAID', 'CASH')
      `, [customerId]);

            execute(`INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount) VALUES (?, ?, 10, 100, 0, 5, 1050)`, [saleId, product1]);
            execute(`INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount) VALUES (?, ?, 10, 100, 0, 12, 1120)`, [saleId, product2]);
            execute(`INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount) VALUES (?, ?, 10, 100, 0, 18, 1180)`, [saleId, product3]);

            // Get tax summary by rate
            const taxSummary = query(`
        SELECT 
          tax_rate,
          SUM(ROUND(amount - (amount * tax_rate / (100 + tax_rate)), 2)) as taxable_value,
          SUM(ROUND(amount * tax_rate / (100 + tax_rate), 2)) as total_tax
        FROM sale_items
        WHERE sale_id = ?
        GROUP BY tax_rate
        ORDER BY tax_rate
      `, [saleId]);

            expect(taxSummary).toHaveLength(3);
            expect(taxSummary[0].tax_rate).toBe(5);
            expect(taxSummary[1].tax_rate).toBe(12);
            expect(taxSummary[2].tax_rate).toBe(18);
        });
    });

    describe('HSN Summary', () => {
        test('should aggregate by HSN code correctly', () => {
            const customerId = execute(`
        INSERT INTO customers (name, phone)
        VALUES ('HSN Test Customer', '1234567890')
      `);

            const product1 = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate, hsn_code, uqc)
        VALUES ('PROD008', 'Product HSN1', 100, 12, '84716099', 'NOS')
      `);

            const product2 = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate, hsn_code, uqc)
        VALUES ('PROD009', 'Product HSN1 v2', 150, 12, '84716099', 'NOS')
      `);

            const product3 = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate, hsn_code, uqc)
        VALUES ('PROD010', 'Product HSN2', 200, 18, '84716098', 'NOS')
      `);

            const saleId = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type)
        VALUES (?, '2026-01-15', 4500, 0, 540, 5040, 'CASH', 'PAID', 'CASH')
      `, [customerId]);

            execute(`INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount) VALUES (?, ?, 10, 100, 0, 12, 1120)`, [saleId, product1]);
            execute(`INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount) VALUES (?, ?, 10, 150, 0, 12, 1680)`, [saleId, product2]);
            execute(`INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount) VALUES (?, ?, 10, 200, 0, 18, 2360)`, [saleId, product3]);

            // Get HSN summary
            const hsnSummary = query(`
        SELECT 
          p.hsn_code,
          p.uqc,
          SUM(si.quantity) as total_quantity,
          SUM(ROUND(si.amount - (si.amount * si.tax_rate / (100 + si.tax_rate)), 2)) as taxable_value,
          SUM(ROUND(si.amount * si.tax_rate / (100 + si.tax_rate), 2)) as total_tax
        FROM sale_items si
        JOIN products p ON si.product_id = p.id
        WHERE si.sale_id = ?
        GROUP BY p.hsn_code, p.uqc
        ORDER BY p.hsn_code
      `, [saleId]);

            expect(hsnSummary).toHaveLength(2);
            expect(hsnSummary[0].hsn_code).toBe('84716098');
            expect(hsnSummary[1].hsn_code).toBe('84716099');
            expect(hsnSummary[1].total_quantity).toBe(20); // 10 + 10
        });
    });

    describe('GSTR-3B Summary', () => {
        test('should calculate net tax liability correctly', () => {
            // Create sales
            const customerId = execute(`
        INSERT INTO customers (name, phone)
        VALUES ('GSTR3B Customer', '1234567890')
      `);

            const productId = execute(`
        INSERT INTO products (code, name, sale_rate, gst_rate)
        VALUES ('PROD011', 'Product 11', 100, 18)
      `);

            const saleId = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type)
        VALUES (?, '2026-01-15', 10000, 0, 1800, 11800, 'CASH', 'PAID', 'CASH')
      `, [customerId]);

            execute(`
        INSERT INTO sale_items (sale_id, product_id, quantity, rate, discount, tax_rate, amount)
        VALUES (?, ?, 100, 100, 0, 18, 11800)
      `, [saleId, productId]);

            // Create purchases (for ITC)
            const supplierId = execute(`
        INSERT INTO suppliers (code, name, phone)
        VALUES ('SUPP001', 'Test Supplier', '9876543210')
      `);

            const purchaseId = execute(`
        INSERT INTO purchases (supplier_id, purchase_date, invoice_no, total_amount, discount, tax_amount, net_amount)
        VALUES (?, '2026-01-10', 'PINV001', 5000, 0, 900, 5900)
      `, [supplierId]);

            execute(`
        INSERT INTO purchase_items (purchase_id, product_id, batch_no, expiry_date, quantity, rate, discount, tax_rate, amount)
        VALUES (?, ?, 'BATCH001', '2027-01-01', 50, 100, 0, 18, 5900)
      `, [purchaseId, productId]);

            // Calculate outward supplies
            const outward = queryOne(`
        SELECT 
          SUM(ROUND(amount - (amount * tax_rate / (100 + tax_rate)), 2)) as taxable_value,
          SUM(ROUND(amount * tax_rate / (100 + tax_rate), 2)) as total_tax
        FROM sale_items
        WHERE sale_id = ?
      `, [saleId]);

            // Calculate ITC
            const itc = queryOne(`
        SELECT 
          SUM(ROUND(amount - (amount * tax_rate / (100 + tax_rate)), 2)) as taxable_value,
          SUM(ROUND(amount * tax_rate / (100 + tax_rate), 2)) as total_itc
        FROM purchase_items
        WHERE purchase_id = ?
      `, [purchaseId]);

            expect(outward.total_tax).toBe(1800);
            expect(itc.total_itc).toBe(900);

            // Net tax liability
            const netLiability = outward.total_tax - itc.total_itc;
            expect(netLiability).toBe(900);
        });
    });
});
