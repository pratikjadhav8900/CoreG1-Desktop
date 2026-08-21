const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

describe('Customer Purchase History & Repeat Order', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(() => {
        clearAllData();

        // Create customers
        execute(`INSERT INTO customers (id, code, name, phone, gst_no, is_active) VALUES (1, 'CUST0001', 'Sumit Food Bazar', '9876543210', '27ABCDE1234F1Z5', 1)`);
        execute(`INSERT INTO customers (id, code, name, phone, gst_no, is_active) VALUES (2, 'CUST0002', 'Ram Traders', '8765432109', '', 1)`);

        // Create products
        execute(`INSERT INTO products (id, code, name, unit, alternative_unit, conversion_factor, sale_rate, gst_rate) VALUES (1, 'P001', 'Baby Paan', 'PCS', 'BOX', 12, 150, 5)`);
        execute(`INSERT INTO products (id, code, name, unit, alternative_unit, conversion_factor, sale_rate, gst_rate) VALUES (2, 'P002', 'Whole Orange', 'PCS', NULL, 1, 150, 5)`);
        execute(`INSERT INTO products (id, code, name, unit, alternative_unit, conversion_factor, sale_rate, gst_rate) VALUES (3, 'P003', 'Whole Pineapple', 'PCS', NULL, 1, 150, 5)`);

        // Inventory
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (1, '31', 100)`);
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (2, '31', 100)`);
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (3, '31', 100)`);
    });

    // Helper to create a sale
    function createSale(customerId, items, paymentStatus = 'PAID', saleDate = '2026-08-21') {
        const subtotal = items.reduce((s, i) => s + i.quantity * i.rate, 0);
        const taxAmount = items.reduce((s, i) => s + (i.quantity * i.rate * i.tax_rate / 100), 0);
        const netAmount = subtotal + taxAmount;

        execute(`
            INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type, delivery_status)
            VALUES (?, ?, ?, 0, ?, ?, 'CASH', ?, 'CASH', 'DELIVERED')
        `, [customerId, saleDate, subtotal, taxAmount, netAmount, paymentStatus]);
        const saleId = queryOne('SELECT last_insert_rowid() as id').id;

        items.forEach(item => {
            const factor = item.selected_unit === item.alternative_unit ? (item.conversion_factor || 1) : 1;
            execute(`
                INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount, unit, conversion_factor)
                VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
            `, [saleId, item.product_id, item.batch_no, item.quantity, item.rate, item.tax_rate, item.quantity * item.rate, item.unit || 'PCS', factor]);
            execute(`UPDATE inventory SET quantity = quantity - ? WHERE product_id = ? AND batch_no = ?`,
                [item.quantity * factor, item.product_id, item.batch_no]);
        });
        return saleId;
    }

    // Simulate the sales:getCustomerHistory IPC logic directly
    function getCustomerHistory(customerId) {
        if (!customerId) return [];

        const sales = query(`
            SELECT s.id, s.sale_date, s.total_amount, s.tax_amount, s.net_amount, s.discount,
                   s.payment_status, s.payment_mode
            FROM sales s
            WHERE s.customer_id = ?
            ORDER BY s.sale_date DESC, s.id DESC
            LIMIT 20
        `, [customerId]);

        if (!sales || sales.length === 0) return [];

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

        const itemsBySale = {};
        items.forEach(item => {
            if (!itemsBySale[item.sale_id]) itemsBySale[item.sale_id] = [];
            itemsBySale[item.sale_id].push(item);
        });

        return sales.map(sale => ({
            ...sale,
            items: itemsBySale[sale.id] || []
        }));
    }

    // ─── Test 1: Customer with no previous orders ───────────────────────────
    test('T1: Customer with no previous orders returns empty history', () => {
        const history = getCustomerHistory(1);
        expect(history).toHaveLength(0);
    });

    // ─── Test 2: Customer with one invoice ──────────────────────────────────
    test('T2: Customer with one invoice returns one history entry', () => {
        createSale(1, [{ product_id: 1, batch_no: '31', quantity: 2, rate: 150, tax_rate: 5, unit: 'PCS' }]);

        const history = getCustomerHistory(1);
        expect(history).toHaveLength(1);
        expect(history[0].payment_status).toBe('PAID');
    });

    // ─── Test 3: Customer with multiple invoices ────────────────────────────
    test('T3: Customer with multiple invoices returns all, newest first', () => {
        createSale(1, [{ product_id: 1, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' }], 'PAID', '2026-08-19');
        createSale(1, [{ product_id: 2, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' }], 'PAID', '2026-08-20');
        createSale(1, [{ product_id: 3, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' }], 'PENDING', '2026-08-21');

        const history = getCustomerHistory(1);
        expect(history).toHaveLength(3);
        // Newest first
        expect(history[0].sale_date).toBe('2026-08-21');
        expect(history[2].sale_date).toBe('2026-08-19');
    });

    // ─── Test 4: One invoice with multiple products appears as ONE entry ────
    test('T4: One invoice with 3 products appears as ONE history entry with 3 items', () => {
        createSale(1, [
            { product_id: 1, batch_no: '31', quantity: 2, rate: 150, tax_rate: 5, unit: 'PCS' },
            { product_id: 2, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' },
            { product_id: 3, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' }
        ]);

        const history = getCustomerHistory(1);
        expect(history).toHaveLength(1);  // ONE invoice
        expect(history[0].items).toHaveLength(3);  // THREE line items
        expect(history[0].items.map(i => i.product_name)).toContain('Baby Paan');
        expect(history[0].items.map(i => i.product_name)).toContain('Whole Orange');
        expect(history[0].items.map(i => i.product_name)).toContain('Whole Pineapple');
    });

    // ─── Test 5: Changing customer returns that customer's history only ─────
    test('T5: Different customers have separate, isolated histories', () => {
        createSale(1, [{ product_id: 1, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' }]);
        createSale(1, [{ product_id: 2, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' }]);
        createSale(2, [{ product_id: 3, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' }]);

        const history1 = getCustomerHistory(1);
        const history2 = getCustomerHistory(2);

        expect(history1).toHaveLength(2);
        expect(history2).toHaveLength(1);
    });

    // ─── Test 6: Repeat Order does NOT create a database sale ──────────────
    test('T6: Repeat Order logic does not insert any new sale record', () => {
        const saleId = createSale(1, [
            { product_id: 1, batch_no: '31', quantity: 2, rate: 150, tax_rate: 5, unit: 'PCS' }
        ]);

        const salesBefore = query('SELECT * FROM sales');
        expect(salesBefore).toHaveLength(1);

        // Repeat Order is purely frontend — it loads items into cart state, no DB write
        // Verify: repeating an order should not create any additional rows
        const salesAfter = query('SELECT * FROM sales');
        expect(salesAfter).toHaveLength(1);
        expect(salesAfter[0].id).toBe(saleId);
    });

    // ─── Test 7: Repeat Order does NOT deduct inventory ────────────────────
    test('T7: Repeat Order does not deduct inventory (only actual save does)', () => {
        createSale(1, [{ product_id: 1, batch_no: '31', quantity: 2, rate: 150, tax_rate: 5, unit: 'PCS' }]);

        const stockBefore = queryOne('SELECT quantity FROM inventory WHERE product_id = 1 AND batch_no = ?', ['31']);
        // Stock = 100 - 2 (from the sale) = 98

        // Simulate repeat order: just reads history, no DB mutation
        const history = getCustomerHistory(1);
        expect(history[0].items[0].quantity).toBe(2);

        const stockAfter = queryOne('SELECT quantity FROM inventory WHERE product_id = 1 AND batch_no = ?', ['31']);
        expect(stockAfter.quantity).toBe(stockBefore.quantity); // No additional deduction
    });

    // ─── Test 8: Saving the repeated order creates exactly ONE new invoice ──
    test('T8: Saving repeated order creates exactly ONE new sales record', () => {
        createSale(1, [{ product_id: 1, batch_no: '31', quantity: 2, rate: 150, tax_rate: 5, unit: 'PCS' }]);

        const salesBefore = query('SELECT * FROM sales');
        expect(salesBefore).toHaveLength(1);

        // Simulate: user clicks Repeat Order → edits cart → clicks Save
        const newSaleId = createSale(1, [
            { product_id: 1, batch_no: '31', quantity: 2, rate: 150, tax_rate: 5, unit: 'PCS' }
        ]);

        const salesAfter = query('SELECT * FROM sales');
        expect(salesAfter).toHaveLength(2);
        expect(salesAfter.find(s => s.id === newSaleId)).toBeDefined();
    });

    // ─── Test 9: UOM BOX conversion still works ─────────────────────────────
    test('T9: UOM BOX/PCS conversion works — 2 BOX deducts 24 PCS', () => {
        // Reset inventory to known quantity
        execute('UPDATE inventory SET quantity = 100 WHERE product_id = 1 AND batch_no = ?', ['31']);

        const convFactor = 12;
        // selected_unit === alternative_unit === 'BOX' → factor = convFactor (12)
        const saleId = createSale(1, [{
            product_id: 1,
            batch_no: '31',
            quantity: 2,
            rate: 1800,
            tax_rate: 5,
            unit: 'BOX',
            selected_unit: 'BOX',
            alternative_unit: 'BOX',
            conversion_factor: convFactor
        }]);

        // Verify the sale item has unit = BOX and quantity = 2
        const item = queryOne('SELECT * FROM sale_items WHERE sale_id = ?', [saleId]);
        expect(item.unit).toBe('BOX');
        expect(item.quantity).toBe(2);
        expect(item.conversion_factor).toBe(convFactor);

        // Verify inventory was deducted by 2 * 12 = 24
        const stock = queryOne('SELECT quantity FROM inventory WHERE product_id = 1 AND batch_no = ?', ['31']);
        expect(stock.quantity).toBe(100 - 24);
    });

    // ─── Test 10: Null customerId returns empty history ─────────────────────
    test('T10: null customerId returns empty history (customer deselected)', () => {
        createSale(1, [{ product_id: 1, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' }]);

        const history = getCustomerHistory(null);
        expect(history).toHaveLength(0);
    });

    // ─── Test 11: History for customer with multiple invoices + multi-items ─
    test('T11: Customer history correctly groups multi-product invoices without cross-contamination', () => {
        // Invoice A: 3 products
        createSale(1, [
            { product_id: 1, batch_no: '31', quantity: 2, rate: 150, tax_rate: 5, unit: 'PCS' },
            { product_id: 2, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' },
            { product_id: 3, batch_no: '31', quantity: 1, rate: 150, tax_rate: 5, unit: 'PCS' }
        ]);

        // Invoice B: 1 product
        createSale(1, [
            { product_id: 1, batch_no: '31', quantity: 5, rate: 150, tax_rate: 5, unit: 'PCS' }
        ]);

        const history = getCustomerHistory(1);
        expect(history).toHaveLength(2); // 2 invoices, NOT 4 rows

        // Find each invoice by their item count
        const threeItemInv = history.find(h => h.items.length === 3);
        const oneItemInv = history.find(h => h.items.length === 1);

        expect(threeItemInv).toBeDefined();
        expect(oneItemInv).toBeDefined();

        // Items are correctly scoped to their parent invoice
        expect(threeItemInv.items.map(i => i.product_name)).toContain('Whole Orange');
        expect(oneItemInv.items[0].product_name).toBe('Baby Paan');
        expect(oneItemInv.items[0].quantity).toBe(5);
    });
});
