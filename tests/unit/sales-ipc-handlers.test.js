const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData, seedTestData } = require('../utils/test-db');

// Mock electron and external dependencies
jest.mock('electron', () => ({
    app: {
        getPath: jest.fn().mockReturnValue('/tmp'),
    },
    dialog: {
        showSaveDialog: jest.fn()
    },
    BrowserWindow: jest.fn()
}));

jest.mock('electron-store', () => {
    return class {
        get() { return {}; }
        set() { }
    }
});

// Mock the real database module to use our test-db adapter
jest.mock('../../main/database', () => {
    const testDb = require('../utils/test-db');
    return {
        query: (sql, params = []) => testDb.query(sql, params),
        queryOne: (sql, params = []) => testDb.queryOne(sql, params),
        transaction: (callback) => callback(),
        execute: (sql, params = []) => {
            const id = testDb.execute(sql, params);
            return { lastInsertRowid: id, changes: 1 };
        }
    };
});

// Import the handlers
const { registerIpcHandlers } = require('../../main/ipc-handlers');

describe('Sales IPC Handlers', () => {
    let handlers = {};
    const mockIpcMain = {
        handle: (channel, handler) => {
            handlers[channel] = handler;
        }
    };

    beforeAll(async () => {
        await initTestDatabase();
        registerIpcHandlers(mockIpcMain, {});
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(async () => {
        clearAllData();
        await seedTestData();
    });

    test('sales:create and sales:update workflows', async () => {
        // 1. Create a credit sale
        // Get customer
        const customer = queryOne('SELECT * FROM customers LIMIT 1');
        // Get product
        const product = queryOne('SELECT * FROM products LIMIT 1');
        // Add some inventory to product batch
        execute(`
            INSERT INTO inventory (product_id, batch_no, quantity)
            VALUES (?, 'BATCH-001', 100)
        `, [product.id]);

        const saleData = {
            customer_id: customer.id,
            sale_date: '2026-08-21',
            total_amount: 100,
            discount: 10,
            tax_amount: 12,
            net_amount: 102,
            payment_mode: 'CREDIT',
            payment_type: 'CREDIT',
            payment_status: 'PENDING',
            items: [
                {
                    product_id: product.id,
                    batch_no: 'BATCH-001',
                    quantity: 1,
                    rate: 100,
                    discount: 10,
                    tax_rate: 12,
                    amount: 102,
                    selected_unit: 'PCS',
                    conversion_factor: 1
                }
            ]
        };

        const result = await handlers['sales:create'](null, saleData);
        expect(result.id).toBeTruthy();

        // Check customer current balance has increased by 102
        const updatedCustomer = queryOne('SELECT current_balance FROM customers WHERE id = ?', [customer.id]);
        expect(updatedCustomer.current_balance).toBe(102);

        // Check inventory has decreased to 99
        const updatedInv = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [product.id, 'BATCH-001']);
        expect(updatedInv.quantity).toBe(99);

        // Check ledger entry exists
        const ledgerEntry = queryOne('SELECT * FROM ledger WHERE customer_id = ?', [customer.id]);
        expect(ledgerEntry.debit).toBe(102);

        // 2. Now EDIT/UPDATE the sale
        const updateData = {
            customer_id: customer.id,
            sale_date: '2026-08-21',
            total_amount: 200,
            discount: 20,
            tax_amount: 24,
            net_amount: 204,
            payment_mode: 'CREDIT',
            payment_type: 'CREDIT',
            payment_status: 'PENDING',
            items: [
                {
                    product_id: product.id,
                    batch_no: 'BATCH-001',
                    quantity: 2,
                    rate: 100,
                    discount: 10,
                    tax_rate: 12,
                    amount: 204,
                    selected_unit: 'PCS',
                    conversion_factor: 1
                }
            ]
        };

        const updateResult = await handlers['sales:update'](null, result.id, updateData);
        expect(updateResult.id).toBe(result.id);

        // Check customer current balance has been updated to 204
        const customerAfterUpdate = queryOne('SELECT current_balance FROM customers WHERE id = ?', [customer.id]);
        expect(customerAfterUpdate.current_balance).toBe(204);

        // Check inventory has decreased to 98
        const invAfterUpdate = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [product.id, 'BATCH-001']);
        expect(invAfterUpdate.quantity).toBe(98);

        // Check ledger entry has updated
        const ledgerAfterUpdate = queryOne('SELECT * FROM ledger WHERE customer_id = ?', [customer.id]);
        expect(ledgerAfterUpdate.debit).toBe(204);
    });
});
