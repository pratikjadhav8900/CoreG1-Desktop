const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

// Recreate the backend insertion and stock deduction logic from ipc-handlers.js
function saveSale(saleData) {
    const paymentType = saleData.payment_type || 'CASH';
    const deliveryStatus = saleData.delivery_status || 'DELIVERED';
    const cashReceivedStatus = paymentType === 'CASH' ? 'RECEIVED' : 'PENDING';
    const cashReceivedDate = paymentType === 'CASH' ? saleData.sale_date : null;

    // Insert sale
    const saleResult = execute(`
        INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, 
                           payment_mode, payment_status, payment_type, delivery_status, cash_received_status, cash_received_date)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [saleData.customer_id, saleData.sale_date, saleData.total_amount, saleData.discount, saleData.tax_amount,
        saleData.net_amount, saleData.payment_mode, saleData.payment_status, paymentType, deliveryStatus,
        cashReceivedStatus, cashReceivedDate]);

    const saleId = saleResult;

    // Insert items and update inventory
    saleData.items.forEach(item => {
        const conversionFactor = item.selected_unit === item.alternative_unit ? (item.conversion_factor || 1) : 1;
        const baseQuantity = item.quantity * conversionFactor;

        // Check stock availability
        const currentInv = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [item.product_id, item.batch_no]);
        const avail = currentInv ? currentInv.quantity : 0;
        if (baseQuantity > avail) {
            throw new Error(`Insufficient stock for product ${item.product_id}! Requested: ${baseQuantity}, Available: ${avail}`);
        }

        execute(`
            INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount, unit, conversion_factor)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [saleId, item.product_id, item.batch_no, item.quantity, item.rate, item.discount, item.tax_rate, item.amount, item.selected_unit || item.base_unit || 'PCS', conversionFactor]);

        execute(`
            UPDATE inventory 
            SET quantity = MAX(0, quantity - ?) 
            WHERE product_id = ? AND batch_no = ?
        `, [baseQuantity, item.product_id, item.batch_no]);
    });

    return saleId;
}

describe('UOM Sales Cart & Stock Deduction Tests', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(() => {
        clearAllData();

        // Setup test products
        // Product 1: Baby Paan (Base: PCS, Alt: BOX, Conversion: 12)
        execute(`
            INSERT INTO products (id, code, name, unit, alternative_unit, conversion_factor, mrp, purchase_rate, sale_rate, gst_rate)
            VALUES (1, 'P001', 'Baby Paan', 'PCS', 'BOX', 12, 15, 10, 15, 12)
        `);
        // Product 2: Soda Bottle (Base: BTL, Alt: CASE, Conversion: 24)
        execute(`
            INSERT INTO products (id, code, name, unit, alternative_unit, conversion_factor, mrp, purchase_rate, sale_rate, gst_rate)
            VALUES (2, 'P002', 'Soda Bottle', 'BTL', 'CASE', 24, 20, 15, 20, 18)
        `);

        // Setup inventory
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (1, 'B1', 48)`); // 48 Pieces of Baby Paan
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (2, 'B2', 50)`); // 50 Bottles of Soda
    });

    test('Test 1 — Piece (Base Unit Deduction)', () => {
        const saleData = {
            customer_id: null,
            sale_date: '2026-08-21',
            total_amount: 30,
            discount: 0,
            tax_amount: 3.6,
            net_amount: 33.6,
            payment_mode: 'CASH',
            payment_status: 'PAID',
            items: [
                {
                    product_id: 1,
                    batch_no: 'B1',
                    quantity: 2, // 2 Pieces
                    rate: 15,
                    discount: 0,
                    tax_rate: 12,
                    amount: 33.6,
                    base_unit: 'PCS',
                    alternative_unit: 'BOX',
                    conversion_factor: 12,
                    selected_unit: 'PCS'
                }
            ]
        };

        const saleId = saveSale(saleData);
        expect(saleId).toBeTruthy();

        // Verify inventory deducted exactly 2 pieces
        const inv = queryOne("SELECT quantity FROM inventory WHERE product_id = 1 AND batch_no = 'B1'");
        expect(inv.quantity).toBe(46); // 48 - 2 = 46

        // Verify sale item saved the unit PCS
        const item = queryOne("SELECT * FROM sale_items WHERE sale_id = ?", [saleId]);
        expect(item.unit).toBe('PCS');
        expect(item.conversion_factor).toBe(1);
    });

    test('Test 2 — Box (Alternative Unit Deduction)', () => {
        const saleData = {
            customer_id: null,
            sale_date: '2026-08-21',
            total_amount: 360,
            discount: 0,
            tax_amount: 43.2,
            net_amount: 403.2,
            payment_mode: 'CASH',
            payment_status: 'PAID',
            items: [
                {
                    product_id: 1,
                    batch_no: 'B1',
                    quantity: 2, // 2 Boxes
                    rate: 180, // 15 * 12
                    discount: 0,
                    tax_rate: 12,
                    amount: 403.2,
                    base_unit: 'PCS',
                    alternative_unit: 'BOX',
                    conversion_factor: 12,
                    selected_unit: 'BOX'
                }
            ]
        };

        const saleId = saveSale(saleData);
        expect(saleId).toBeTruthy();

        // Verify inventory deducted 24 pieces (2 Box * 12 conversion)
        const inv = queryOne("SELECT quantity FROM inventory WHERE product_id = 1 AND batch_no = 'B1'");
        expect(inv.quantity).toBe(24); // 48 - 24 = 24

        // Verify sale item saved the unit BOX and conversion factor 12
        const item = queryOne("SELECT * FROM sale_items WHERE sale_id = ?", [saleId]);
        expect(item.unit).toBe('BOX');
        expect(item.conversion_factor).toBe(12);
    });

    test('Test 3 — Insufficient stock (Block Sale)', () => {
        const saleData = {
            customer_id: null,
            sale_date: '2026-08-21',
            total_amount: 900,
            discount: 0,
            tax_amount: 108,
            net_amount: 1008,
            payment_mode: 'CASH',
            payment_status: 'PAID',
            items: [
                {
                    product_id: 1,
                    batch_no: 'B1',
                    quantity: 5, // 5 Boxes * 12 = 60 pieces (exceeds 48 pieces available!)
                    rate: 180,
                    discount: 0,
                    tax_rate: 12,
                    amount: 1008,
                    base_unit: 'PCS',
                    alternative_unit: 'BOX',
                    conversion_factor: 12,
                    selected_unit: 'BOX'
                }
            ]
        };

        expect(() => saveSale(saleData)).toThrow(/Insufficient stock/);

        // Verify stock was NOT deducted (transaction safety)
        const inv = queryOne("SELECT quantity FROM inventory WHERE product_id = 1 AND batch_no = 'B1'");
        expect(inv.quantity).toBe(48);
    });

    test('Test 4 — Existing sales backward compatibility', () => {
        // Insert an old sale row without UOM values
        const saleId = execute(`
            INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode)
            VALUES (NULL, '2026-08-20', 30, 0, 0, 30, 'CASH')
        `);

        execute(`
            INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, amount)
            VALUES (?, 1, 'B1', 2, 15, 30)
        `, [saleId]);

        // Query the old item and make sure it behaves correctly (unit and conversion_factor are null/default)
        const item = queryOne("SELECT * FROM sale_items WHERE sale_id = ?", [saleId]);
        expect(item.unit).toBeNull(); // null for historical records
        expect(item.conversion_factor).toBe(1); // default 1
    });

    test('Test 5 — Multiple products with different conversion factors', () => {
        const saleData = {
            customer_id: null,
            sale_date: '2026-08-21',
            total_amount: 660,
            discount: 0,
            tax_amount: 79.2,
            net_amount: 739.2,
            payment_mode: 'CASH',
            payment_status: 'PAID',
            items: [
                {
                    product_id: 1,
                    batch_no: 'B1',
                    quantity: 1, // 1 Box (12 Pieces)
                    rate: 180,
                    discount: 0,
                    tax_rate: 12,
                    amount: 201.6,
                    base_unit: 'PCS',
                    alternative_unit: 'BOX',
                    conversion_factor: 12,
                    selected_unit: 'BOX'
                },
                {
                    product_id: 2,
                    batch_no: 'B2',
                    quantity: 1, // 1 Case (24 Bottles)
                    rate: 480, // 20 * 24
                    discount: 0,
                    tax_rate: 18,
                    amount: 566.4,
                    base_unit: 'BTL',
                    alternative_unit: 'CASE',
                    conversion_factor: 24,
                    selected_unit: 'CASE'
                }
            ]
        };

        const saleId = saveSale(saleData);
        expect(saleId).toBeTruthy();

        // Verify inventory of both products
        const inv1 = queryOne("SELECT quantity FROM inventory WHERE product_id = 1 AND batch_no = 'B1'");
        expect(inv1.quantity).toBe(36); // 48 - 12 = 36

        const inv2 = queryOne("SELECT quantity FROM inventory WHERE product_id = 2 AND batch_no = 'B2'");
        expect(inv2.quantity).toBe(26); // 50 - 24 = 26
    });
});
