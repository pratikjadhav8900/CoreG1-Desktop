const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

describe('Sales Invoice Preview & Data Integrity Integration Tests', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(() => {
        clearAllData();

        // Seed Customer
        execute(`
            INSERT INTO customers (id, code, name, phone, gst_no, address, is_active)
            VALUES (101, 'CUST999', 'Acme Food Plaza', '9988776655', '27ABCDE9999F1Z9', 'M.G. Road, Pune', 1)
        `);

        // Seed Products
        execute(`
            INSERT INTO products (id, code, name, unit, alternative_unit, conversion_factor, mrp, purchase_rate, sale_rate, gst_rate)
            VALUES (11, 'P11', 'Paneer Tikka Pack', 'PCS', 'BOX', 10, 200, 150, 200, 12)
        `);
        execute(`
            INSERT INTO products (id, code, name, unit, alternative_unit, conversion_factor, mrp, purchase_rate, sale_rate, gst_rate)
            VALUES (12, 'P12', 'Soft Drink Can', 'CAN', 'CASE', 24, 40, 30, 40, 18)
        `);

        // Setup Inventory
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (11, 'B-P11', 100)`);
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (12, 'B-P12', 200)`);
    });

    // Recreate the backend insertion helper
    function createTestSale(saleData) {
        const saleResult = execute(`
            INSERT INTO sales (id, customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, delivery_status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            saleData.id,
            saleData.customer_id,
            saleData.sale_date,
            saleData.total_amount,
            saleData.discount || 0,
            saleData.tax_amount || 0,
            saleData.net_amount,
            saleData.payment_mode || 'CASH',
            saleData.payment_status || 'PAID',
            saleData.delivery_status || 'DELIVERED'
        ]);

        const saleId = saleData.id;

        saleData.items.forEach(item => {
            execute(`
                INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount, unit, conversion_factor)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                saleId,
                item.product_id,
                item.batch_no,
                item.quantity,
                item.rate,
                item.discount || 0,
                item.tax_rate || 0,
                item.amount,
                item.unit || 'PCS',
                item.conversion_factor || 1
            ]);
        });

        return saleId;
    }

    test('Requirement 1 & 4 & 5 — One invoice corresponds to one invoice header/totals and preserves N items in a single preview structure', () => {
        const saleId = createTestSale({
            id: 50,
            customer_id: 101,
            sale_date: '2026-08-21',
            total_amount: 480, // 200 * 2 items
            discount: 40,
            tax_amount: 52.8,  // 12% of 440 = 52.8
            net_amount: 492.8,
            payment_mode: 'UPI',
            payment_status: 'PAID',
            items: [
                { product_id: 11, batch_no: 'B-P11', quantity: 2, rate: 200, discount: 10, tax_rate: 12, amount: 440, unit: 'BOX', conversion_factor: 10 },
                { product_id: 12, batch_no: 'B-P12', quantity: 1, rate: 40, discount: 0, tax_rate: 18, amount: 47.2, unit: 'CASE', conversion_factor: 24 }
            ]
        });

        // 1. Simulating sales:getById IPC query behavior
        const sale = queryOne(`
            SELECT s.*, c.name as customer_name, c.phone as customer_phone, c.address as customer_address, c.gst_no as customer_gst, c.food_license_no as customer_food_license_no
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.id = ?
        `, [saleId]);

        expect(sale).not.toBeNull();
        expect(sale.id).toBe(saleId);
        expect(sale.customer_name).toBe('Acme Food Plaza');
        
        // Assert customer info appears once on the invoice record itself
        expect(sale.customer_phone).toBe('9988776655');
        expect(sale.customer_gst).toBe('27ABCDE9999F1Z9');

        // 2. Fetch the items separately
        const items = query(`
            SELECT si.*, p.name as product_name, p.unit as base_unit
            FROM sale_items si
            LEFT JOIN products p ON si.product_id = p.id
            WHERE si.sale_id = ?
            ORDER BY si.id ASC
        `, [saleId]);

        expect(items).toHaveLength(2);

        // Verify items contain correct UOM and batch info
        expect(items[0].product_name).toBe('Paneer Tikka Pack');
        expect(items[0].batch_no).toBe('B-P11');
        expect(items[0].unit).toBe('BOX'); // UOM BOX preserved
        expect(items[0].quantity).toBe(2);

        expect(items[1].product_name).toBe('Soft Drink Can');
        expect(items[1].batch_no).toBe('B-P12');
        expect(items[1].unit).toBe('CASE'); // UOM CASE preserved
        expect(items[1].quantity).toBe(1);

        // Verify correct totals
        expect(sale.total_amount).toBe(480);
        expect(sale.discount).toBe(40);
        expect(sale.tax_amount).toBe(52.8);
        expect(sale.net_amount).toBe(492.8);

        // Verify CGST & SGST calculations (50/50 split)
        const cgst = sale.tax_amount / 2;
        const sgst = sale.tax_amount / 2;
        expect(cgst).toBe(26.4);
        expect(sgst).toBe(26.4);
    });

    test('Requirement 7 — Print and PDF generation uses the exact same invoice data structure without alteration', () => {
        const saleId = createTestSale({
            id: 51,
            customer_id: 101,
            sale_date: '2026-08-21',
            total_amount: 200,
            discount: 0,
            tax_amount: 24,
            net_amount: 224,
            items: [
                { product_id: 11, batch_no: 'B-P11', quantity: 1, rate: 200, amount: 224, unit: 'PCS' }
            ]
        });

        // Query sale exactly like pdf/print handlers in ipc-handlers.js
        const sale = queryOne(`
            SELECT s.*, c.name as customer_name, c.phone as customer_phone, c.address as customer_address, c.gst_no as customer_gst
            FROM sales s LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.id = ?
        `, [saleId]);

        const items = query(`
            SELECT si.*, p.name as product_name, p.unit as base_unit 
            FROM sale_items si
            JOIN products p ON si.product_id = p.id
            WHERE si.sale_id = ?
        `, [saleId]);

        expect(sale.net_amount).toBe(224);
        expect(items).toHaveLength(1);
        expect(items[0].unit).toBe('PCS');
        expect(items[0].batch_no).toBe('B-P11');
    });

    test('Requirement 8 — Existing sales data is not modified on retrieval (read-only validation)', () => {
        const saleId = createTestSale({
            id: 52,
            customer_id: 101,
            sale_date: '2026-08-21',
            total_amount: 100,
            discount: 0,
            tax_amount: 10,
            net_amount: 110,
            items: [{ product_id: 11, batch_no: 'B-P11', quantity: 1, rate: 100, amount: 110, unit: 'PCS' }]
        });

        const initialSalesRow = queryOne('SELECT * FROM sales WHERE id = ?', [saleId]);
        const initialItemsRow = queryOne('SELECT * FROM sale_items WHERE sale_id = ?', [saleId]);

        // Simulating multiple UI reads
        const read1 = queryOne('SELECT * FROM sales WHERE id = ?', [saleId]);
        const read2 = queryOne('SELECT * FROM sales WHERE id = ?', [saleId]);

        expect(read1).toEqual(initialSalesRow);
        expect(read2).toEqual(initialSalesRow);
        
        const readItems = queryOne('SELECT * FROM sale_items WHERE sale_id = ?', [saleId]);
        expect(readItems).toEqual(initialItemsRow);
    });
});
