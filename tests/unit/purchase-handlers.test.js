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
        query: testDb.query,
        queryOne: testDb.queryOne,
        transaction: (callback) => callback(), // Simple pass-through for transaction in tests
        execute: (sql, params) => {
            const id = testDb.execute(sql, params);
            return { lastInsertRowid: id, changes: 1 };
        }
    };
});

// Import the handlers
const { registerIpcHandlers } = require('../../main/ipc-handlers');

describe('Purchase IPC Handlers', () => {
    let handlers = {};
    const mockIpcMain = {
        handle: (channel, handler) => {
            handlers[channel] = handler;
        }
    };

    beforeAll(async () => {
        await initTestDatabase();
        // Register handlers once
        registerIpcHandlers(mockIpcMain, {});
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(async () => {
        clearAllData();
        await seedTestData();
    });

    describe('purchases:create', () => {
        test('should create a purchase with items and update inventory', async () => {
            try {
                console.error('DEBUG: Starting test');
                const probe = queryOne('SELECT 1 as val');
                console.error('DEBUG: Probe result:', JSON.stringify(probe));

                const supplier = queryOne('SELECT id FROM suppliers WHERE code = ?', ['SUPP001']);
                const product = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);

                console.error('DEBUG: Supplier/Product:', JSON.stringify({ supplier, product }));

                const purchaseData = {
                    supplier_id: supplier.id,
                    purchase_date: '2026-01-13',
                    invoice_no: 'INV-TEST-001',
                    total_amount: 1000,
                    discount: 0,
                    tax_amount: 50,
                    net_amount: 1050,
                    items: [
                        {
                            product_id: product.id,
                            batch_no: 'BATCH-TEST-1',
                            expiry_date: '2027-01-01',
                            quantity: 10,
                            rate: 100,
                            discount: 0,
                            tax_rate: 5,
                            amount: 1050
                        }
                    ]
                };

                console.error('DEBUG: Calling create handler');
                const result = await handlers['purchases:create'](null, purchaseData);
                console.error('DEBUG: Handler returned', result);

                expect(result.id).toBeTruthy();

                // Verify purchase created
                const createdPurchase = queryOne('SELECT * FROM purchases WHERE id = ?', [result.id]);
                expect(createdPurchase.invoice_no).toBe('INV-TEST-001');

                // Verify items created
                const items = query('SELECT * FROM purchase_items WHERE purchase_id = ?', [result.id]);
                expect(items.length).toBe(1);
                expect(items[0].batch_no).toBe('BATCH-TEST-1');

                // Verify inventory updated
                const inventory = queryOne('SELECT * FROM inventory WHERE product_id = ? AND batch_no = ?', [product.id, 'BATCH-TEST-1']);
                expect(inventory).toBeTruthy();
                expect(inventory.quantity).toBe(10);
            } catch (error) {
                console.error('TEST ERROR:', error);
                throw error;
            }
        });
    });

    describe('purchases:getById', () => {
        test('should return purchase with full item details (product names)', async () => {
            const supplier = queryOne('SELECT id FROM suppliers limit 1');
            const product = queryOne('SELECT id FROM products limit 1');

            // Manually insert purchase to test retrieval
            const purchaseId = execute(`
                INSERT INTO purchases (supplier_id, purchase_date, invoice_no, total_amount, net_amount)
                VALUES (?, ?, ?, ?, ?)
            `, [supplier.id, '2026-01-13', 'INV-GET-001', 500, 500]);

            execute(`
                INSERT INTO purchase_items (purchase_id, product_id, batch_no, expiry_date, quantity, rate, amount)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [purchaseId, product.id, 'BATCH-GET', '2027-01-01', 5, 100, 500]);

            const fetched = await handlers['purchases:getById'](null, purchaseId);

            expect(fetched).toBeTruthy();
            expect(fetched.items).toHaveLength(1);
            // Verify joined fields
            expect(fetched.items[0].product_name).toBeTruthy();
            expect(fetched.items[0].product_code).toBeTruthy();
            expect(fetched.supplier_name).toBeTruthy();
        });
    });

    describe('purchases:update', () => {
        test('should update purchase and handle inventory changes (revert old, apply new)', async () => {
            try {
                const supplier = queryOne('SELECT id FROM suppliers limit 1');
                const product1 = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);
                const product2 = queryOne('SELECT id FROM products WHERE code = ?', ['PROD002']);

                // 1. Create initial purchase
                const createData = {
                    supplier_id: supplier.id,
                    purchase_date: '2026-01-13',
                    invoice_no: 'INV-UPD-001',
                    total_amount: 1000,
                    net_amount: 1000,
                    items: [
                        {
                            product_id: product1.id,
                            batch_no: 'BATCH-UPD-1',
                            expiry_date: '2027-01-01',
                            quantity: 10, // Stock +10
                            rate: 100,
                            discount: 0,
                            tax_rate: 0,
                            amount: 1000
                        }
                    ]
                };
                const created = await handlers['purchases:create'](null, createData);
                const purchaseId = created.id;

                // Verify initial inventory
                let inv1 = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [product1.id, 'BATCH-UPD-1']);
                expect(inv1.quantity).toBe(10);


                // 2. Update purchase: Change Item 1 qty, Add Item 2
                const updateData = {
                    supplier_id: supplier.id,
                    purchase_date: '2026-01-13',
                    invoice_no: 'INV-UPD-001',
                    total_amount: 1500, // Changed
                    discount: 0,
                    tax_amount: 0,
                    net_amount: 1500, // Changed
                    items: [
                        {
                            product_id: product1.id,
                            batch_no: 'BATCH-UPD-1',
                            expiry_date: '2027-01-01',
                            quantity: 15, // Changed from 10 to 15
                            rate: 100,
                            discount: 0,
                            tax_rate: 0,
                            amount: 1500
                        },
                        {
                            product_id: product2.id,
                            batch_no: 'BATCH-UPD-2',
                            expiry_date: '2027-01-01',
                            quantity: 5, // New item
                            rate: 100,
                            discount: 0,
                            tax_rate: 0,
                            amount: 500
                        }
                    ]
                };

                console.error('DEBUG: Calling update handler');
                await handlers['purchases:update'](null, purchaseId, updateData);
                console.error('DEBUG: Update handler finished');

                // 3. Verify Changes

                // Verify purchase record
                const updatedPurchase = queryOne('SELECT * FROM purchases WHERE id = ?', [purchaseId]);
                expect(updatedPurchase.net_amount).toBe(1500);

                // Verify Items (Old should be gone, replaced by new)
                const items = query('SELECT * FROM purchase_items WHERE purchase_id = ? ORDER BY product_id', [purchaseId]);
                expect(items).toHaveLength(2);
                expect(items[0].quantity).toBe(15);
                expect(items[1].quantity).toBe(5);

                // Verify Inventory
                // Item 1: Was 10, should be reverted (-10) then added (+15) = 15. 
                // NOTE: seedTestData might have added unrelated inventory, but this batch is unique to test.
                inv1 = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [product1.id, 'BATCH-UPD-1']);
                expect(inv1.quantity).toBe(15);

                // Item 2: New item, +5
                const inv2 = queryOne('SELECT quantity FROM inventory WHERE product_id = ? AND batch_no = ?', [product2.id, 'BATCH-UPD-2']);
                expect(inv2.quantity).toBe(5);
            } catch (error) {
                console.error('TEST ERROR UPD:', error);
                throw error;
            }
        });
    });
});
