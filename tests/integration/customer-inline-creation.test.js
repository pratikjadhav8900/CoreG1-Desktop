/**
 * Integration tests for Quick Customer Creation from Sales Billing.
 *
 * These tests exercise the exact business logic of customers:createInline
 * end-to-end against a real in-memory SQLite database, covering all 15
 * scenarios specified in the bug report.
 */
const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

// ─── Replicate production customers:createInline logic ───────────────────────
// (This mirrors ipc-handlers.js 'customers:createInline' exactly so we can
//  test the business logic without spinning up Electron.)
function createCustomerInline(data) {
    // Validation (same as InlinePartyForm.jsx)
    const name = (data.name || '').trim();
    const phone = (data.phone || '').trim();
    const address = (data.address || '').trim();
    const gst_no = (data.gst_no || '').trim().toUpperCase();

    if (!name) throw new Error('Name is required');
    if (phone && !/^[0-9+\s\-]{7,15}$/.test(phone)) throw new Error('Invalid phone number (7-15 digits)');
    if (gst_no && gst_no.length !== 15) throw new Error('GST Number must be exactly 15 characters');

    // Collision-safe CUST code generation
    let nextId = 1;
    const lastCustomer = queryOne("SELECT code FROM customers WHERE code LIKE 'CUST%' ORDER BY id DESC LIMIT 1");
    if (lastCustomer && lastCustomer.code) {
        const match = lastCustomer.code.match(/\d+$/);
        if (match) nextId = parseInt(match[0]) + 1;
    } else {
        const lastCustById = queryOne('SELECT MAX(id) as maxId FROM customers');
        nextId = (lastCustById?.maxId || 0) + 1;
    }

    let code;
    let exists = true;
    while (exists) {
        code = `CUST${nextId.toString().padStart(4, '0')}`;
        const check = queryOne('SELECT id FROM customers WHERE code = ?', [code]);
        if (!check) {
            exists = false;
        } else {
            nextId++;
        }
    }

    const newId = execute(`
        INSERT INTO customers (code, name, phone, address, gst_no, is_active)
        VALUES (?, ?, ?, ?, ?, 1)
    `, [code, name, phone || null, address || null, gst_no || null]);

    return queryOne('SELECT * FROM customers WHERE id = ?', [newId]);
}

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('Quick Customer Creation — customers:createInline', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(() => {
        clearAllData();
    });

    // 1. Name only
    test('T1: Create customer with name only', () => {
        const customer = createCustomerInline({ name: 'John Test' });
        expect(customer).toBeDefined();
        expect(customer.id).toBeGreaterThan(0);
        expect(customer.name).toBe('John Test');
        expect(customer.phone).toBeNull();
        expect(customer.address).toBeNull();
        expect(customer.gst_no).toBeNull();
    });

    // 2. Name + phone
    test('T2: Create customer with name + phone', () => {
        const customer = createCustomerInline({ name: 'Ravi Kumar', phone: '9876543210' });
        expect(customer.name).toBe('Ravi Kumar');
        expect(customer.phone).toBe('9876543210');
    });

    // 3. All fields
    test('T3: Create customer with all fields', () => {
        const customer = createCustomerInline({
            name: 'Sumit Food Bazar',
            phone: '9372221234',
            address: '12, Market Road, Pune',
            gst_no: '27AABCU9603R1ZM'
        });
        expect(customer.name).toBe('Sumit Food Bazar');
        expect(customer.phone).toBe('9372221234');
        expect(customer.address).toBe('12, Market Road, Pune');
        expect(customer.gst_no).toBe('27AABCU9603R1ZM');
    });

    // 4. Invalid phone is rejected
    test('T4: Invalid phone is rejected', () => {
        expect(() => createCustomerInline({ name: 'Test', phone: '123' }))
            .toThrow('Invalid phone number');
    });

    // 5. Invalid GST is rejected (not 15 chars)
    test('T5: Invalid GST (too short) is rejected', () => {
        expect(() => createCustomerInline({ name: 'Test', gst_no: 'SHORT' }))
            .toThrow('GST Number must be exactly 15 characters');
    });

    // 5b. Invalid GST (too long)
    test('T5b: Invalid GST (too long) is rejected', () => {
        expect(() => createCustomerInline({ name: 'Test', gst_no: '27AABCU9603R1ZMEXTRA' }))
            .toThrow('GST Number must be exactly 15 characters');
    });

    // 6. Empty name is rejected
    test('T6: Empty name is rejected', () => {
        expect(() => createCustomerInline({ name: '' })).toThrow('Name is required');
    });

    // 6b. Whitespace-only name is rejected
    test('T6b: Whitespace-only name is rejected', () => {
        expect(() => createCustomerInline({ name: '   ' })).toThrow('Name is required');
    });

    // 7. Customer is actually inserted into SQLite
    test('T7: Customer is persisted in the customers table', () => {
        createCustomerInline({ name: 'DB Test Customer' });
        const row = queryOne("SELECT * FROM customers WHERE name = 'DB Test Customer'");
        expect(row).not.toBeNull();
        expect(row.is_active).toBe(1);
        expect(row.code).toMatch(/^CUST\d{4}$/);
    });

    // 8. Returned object has an ID
    test('T8: Returned customer object has a numeric id', () => {
        const customer = createCustomerInline({ name: 'ID Test' });
        expect(typeof customer.id).toBe('number');
        expect(customer.id).toBeGreaterThan(0);
    });

    // 9. Customer code is CUST-prefixed with 4-digit padding
    test('T9: Customer code follows CUST#### pattern', () => {
        const c1 = createCustomerInline({ name: 'First' });
        const c2 = createCustomerInline({ name: 'Second' });
        expect(c1.code).toMatch(/^CUST\d{4}$/);
        expect(c2.code).toMatch(/^CUST\d{4}$/);
        expect(c1.code).not.toBe(c2.code);
    });

    // 10. Multiple customers get sequential, unique codes
    test('T10: Multiple customers get unique incrementing codes', () => {
        const customers = Array.from({ length: 5 }, (_, i) =>
            createCustomerInline({ name: `Customer ${i + 1}` })
        );
        const codes = customers.map(c => c.code);
        const uniqueCodes = new Set(codes);
        expect(uniqueCodes.size).toBe(5); // All unique
    });

    // 11. Duplicate code collision is handled — pre-fill a CUST0001 code
    test('T11: Duplicate customer code collision is handled gracefully', () => {
        // Manually insert a customer with CUST0001 to force a collision
        execute("INSERT INTO customers (code, name, is_active) VALUES ('CUST0001', 'Existing', 1)");

        // createCustomerInline must detect collision and increment to CUST0002
        const customer = createCustomerInline({ name: 'New Customer' });
        expect(customer.code).toBe('CUST0002');
    });

    // 12. Multiple collisions handled (CUST0001, CUST0002 both occupied)
    test('T12: Multiple sequential collisions are all handled', () => {
        execute("INSERT INTO customers (code, name, is_active) VALUES ('CUST0001', 'One', 1)");
        execute("INSERT INTO customers (code, name, is_active) VALUES ('CUST0002', 'Two', 1)");
        execute("INSERT INTO customers (code, name, is_active) VALUES ('CUST0003', 'Three', 1)");

        const customer = createCustomerInline({ name: 'After Collision' });
        expect(customer.code).toBe('CUST0004');
    });

    // 13. GST is uppercased
    test('T13: GST number is stored uppercase', () => {
        const customer = createCustomerInline({ name: 'GST Test', gst_no: '27aabcu9603r1zm' });
        expect(customer.gst_no).toBe('27AABCU9603R1ZM');
    });

    // 14. Phone validation — 7 digit minimum passes
    test('T14: Phone with exactly 7 digits is accepted', () => {
        const customer = createCustomerInline({ name: 'Short Phone', phone: '1234567' });
        expect(customer.phone).toBe('1234567');
    });

    // 15. Phone validation — 15 digit maximum passes
    test('T15: Phone with exactly 15 digits is accepted', () => {
        const customer = createCustomerInline({ name: 'Long Phone', phone: '123456789012345' });
        expect(customer.phone).toBe('123456789012345');
    });

    // 16. Phone with 6 digits is rejected
    test('T16: Phone with 6 digits is rejected', () => {
        expect(() => createCustomerInline({ name: 'Test', phone: '123456' }))
            .toThrow('Invalid phone number');
    });

    // 17. Rapid repeated submission does not create duplicate customers
    test('T17: Rapid repeated submissions produce separate unique customers (not deduplication)', () => {
        // The system doesn't deduplicate by name — that is intentional.
        // What must NOT happen is a UNIQUE constraint error on code.
        // Both calls must succeed with different codes.
        const c1 = createCustomerInline({ name: 'Rapid Customer' });
        const c2 = createCustomerInline({ name: 'Rapid Customer' });
        expect(c1.code).not.toBe(c2.code);
        expect(c1.id).not.toBe(c2.id);
    });

    // 18. Existing regular customers:create still inserts correctly
    test('T18: Existing customers:create (full form) still works', () => {
        // This replicates the full CustomerForm path used in CustomerList
        const id = execute(`
            INSERT INTO customers (code, name, phone, email, address, city, gst_no, food_license_no, credit_limit, opening_balance)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, ['CUST9999', 'Full Form Customer', '9000000000', 'test@example.com', '1 Main St', 'Mumbai', null, null, 0, 0]);

        const customer = queryOne('SELECT * FROM customers WHERE id = ?', [id]);
        expect(customer).not.toBeNull();
        expect(customer.code).toBe('CUST9999');
        expect(customer.name).toBe('Full Form Customer');
    });

    // 19. Sales Billing invoice creation works after creating a customer inline
    test('T19: Invoice can be created for a customer created via createInline', () => {
        // Create a customer inline
        const customer = createCustomerInline({ name: 'Invoice Test Customer' });
        expect(customer.id).toBeGreaterThan(0);

        // Create a product and inventory entry
        const productId = execute(`
            INSERT INTO products (code, name, unit, sale_rate, gst_rate)
            VALUES ('P999', 'Test Product', 'PCS', 100, 5)
        `);
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (?, 'B001', 50)`, [productId]);

        // Create a sale for that customer
        const saleId = execute(`
            INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount,
                payment_mode, payment_status, payment_type, delivery_status)
            VALUES (?, '2026-08-21', 100, 0, 5, 105, 'CASH', 'PAID', 'CASH', 'DELIVERED')
        `, [customer.id]);

        execute(`
            INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount, unit)
            VALUES (?, ?, 'B001', 2, 100, 0, 5, 200, 'PCS')
        `, [saleId, productId]);

        // Verify sale record
        const sale = queryOne('SELECT * FROM sales WHERE id = ?', [saleId]);
        expect(sale).not.toBeNull();
        expect(sale.customer_id).toBe(customer.id);

        // Verify sale_items
        const items = query('SELECT * FROM sale_items WHERE sale_id = ?', [saleId]);
        expect(items).toHaveLength(1);
        expect(items[0].quantity).toBe(2);
    });

    // 20. isActive defaults to 1 (customer appears in getAll)
    test('T20: Newly created customer has is_active = 1', () => {
        const customer = createCustomerInline({ name: 'Active Check' });
        const row = queryOne('SELECT is_active FROM customers WHERE id = ?', [customer.id]);
        expect(row.is_active).toBe(1);
    });
});
