const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

// Recreate the code generation logic from the handlers
function generateCustomerCode() {
    let nextId = 1;
    const lastCustomer = queryOne("SELECT code FROM customers WHERE code LIKE 'CUST%' ORDER BY id DESC LIMIT 1");
    if (lastCustomer && lastCustomer.code) {
        const match = lastCustomer.code.match(/\d+$/);
        if (match) {
            nextId = parseInt(match[0]) + 1;
        }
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
    return code;
}

function generateSupplierCode() {
    let nextId = 1;
    const lastSupplier = queryOne("SELECT code FROM suppliers WHERE code LIKE 'SUPP%' ORDER BY id DESC LIMIT 1");
    if (lastSupplier && lastSupplier.code) {
        const match = lastSupplier.code.match(/\d+$/);
        if (match) {
            nextId = parseInt(match[0]) + 1;
        }
    } else {
        const lastSuppById = queryOne('SELECT MAX(id) as maxId FROM suppliers');
        nextId = (lastSuppById?.maxId || 0) + 1;
    }

    let code;
    let exists = true;
    while (exists) {
        code = `SUPP${nextId.toString().padStart(4, '0')}`;
        const check = queryOne('SELECT id FROM suppliers WHERE code = ?', [code]);
        if (!check) {
            exists = false;
        } else {
            nextId++;
        }
    }
    return code;
}

describe('Inline Creation & Code Generation Tests', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(() => {
        clearAllData();
    });

    describe('Customer Code Generation', () => {
        test('should generate CUST0001 when empty', () => {
            const code = generateCustomerCode();
            expect(code).toBe('CUST0001');
        });

        test('should increment CUST code based on last CUST code', () => {
            execute(`INSERT INTO customers (code, name) VALUES ('CUST0005', 'Test')`);
            const code = generateCustomerCode();
            expect(code).toBe('CUST0006');
        });

        test('should handle missing intermediate codes gracefully', () => {
            execute(`INSERT INTO customers (id, code, name) VALUES (1, 'CUST0001', 'Test')`);
            execute(`INSERT INTO customers (id, code, name) VALUES (3, 'CUST0003', 'Test')`);
            // The last CUST code is CUST0003, next should be CUST0004
            const code = generateCustomerCode();
            expect(code).toBe('CUST0004');
        });

        test('should avoid collision with custom or manually added code', () => {
            execute(`INSERT INTO customers (id, code, name) VALUES (1, 'CUST0001', 'Test')`);
            // Suppose ID 2 has a custom code CUST0003
            execute(`INSERT INTO customers (id, code, name) VALUES (2, 'CUST0003', 'Test')`);
            // When querying last code by id desc, it gets CUST0003
            // It suggests next code as CUST0004. But wait, if CUST0004 doesn't exist, it uses CUST0004
            const code = generateCustomerCode();
            expect(code).toBe('CUST0004');
        });

        test('should handle loop check collision prevention', () => {
            execute(`INSERT INTO customers (id, code, name) VALUES (1, 'CUST0001', 'Test')`);
            // Insert CUST0002
            execute(`INSERT INTO customers (id, code, name) VALUES (2, 'CUST0002', 'Test')`);
            // Insert CUST0003 out of order (ID is 5, but code is CUST0003)
            execute(`INSERT INTO customers (id, code, name) VALUES (5, 'CUST0003', 'Test')`);
            // Insert CUST0004 (ID is 3, code is CUST0004)
            execute(`INSERT INTO customers (id, code, name) VALUES (3, 'CUST0004', 'Test')`);
            // When querying last code by id desc, ID 5 has CUST0003. So it suggests CUST0004.
            // But CUST0004 is already in the database at ID 3!
            // The loop should check CUST0004, see it exists, increment nextId, and generate CUST0005.
            const code = generateCustomerCode();
            expect(code).toBe('CUST0005');
        });
    });

    describe('Supplier Code Generation', () => {
        test('should generate SUPP0001 when empty', () => {
            const code = generateSupplierCode();
            expect(code).toBe('SUPP0001');
        });

        test('should increment SUPP code and prevent collisions', () => {
            execute(`INSERT INTO suppliers (id, code, name) VALUES (1, 'SUPP0001', 'Test')`);
            execute(`INSERT INTO suppliers (id, code, name) VALUES (3, 'SUPP0003', 'Test')`);
            execute(`INSERT INTO suppliers (id, code, name) VALUES (2, 'SUPP0002', 'Test')`);
            // Supp0003 is in DB, next should be SUPP0004
            const code = generateSupplierCode();
            expect(code).toBe('SUPP0004');
        });
    });

    describe('Database Inserts', () => {
        test('should successfully insert customer with Name only', () => {
            const code = generateCustomerCode();
            const id = execute(`
                INSERT INTO customers (code, name, phone, address, gst_no, food_license_no, credit_limit, opening_balance)
                VALUES (?, ?, NULL, NULL, NULL, NULL, 0, 0)
            `, [code, 'John Test']);
            expect(id).toBeTruthy();
            
            const customer = queryOne('SELECT * FROM customers WHERE id = ?', [id]);
            expect(customer.name).toBe('John Test');
            expect(customer.code).toBe('CUST0001');
            expect(customer.phone).toBeNull();
        });

        test('should successfully insert customer with full valid details', () => {
            const code = generateCustomerCode();
            const id = execute(`
                INSERT INTO customers (code, name, phone, address, gst_no, food_license_no, credit_limit, opening_balance)
                VALUES (?, ?, ?, ?, ?, NULL, 0, 0)
            `, [code, 'John Test B', '9876543210', '123 St', '27AAAAA1234A1Z']);
            expect(id).toBeTruthy();

            const customer = queryOne('SELECT * FROM customers WHERE id = ?', [id]);
            expect(customer.name).toBe('John Test B');
            expect(customer.phone).toBe('9876543210');
            expect(customer.gst_no).toBe('27AAAAA1234A1Z');
        });
    });
});
