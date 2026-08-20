const sql = require('sql.js');
const fs = require('fs');
const path = require('path');

let testDb = null;

/**
 * Initialize a fresh test database
 */
async function initTestDatabase() {
    const SQL = await sql();
    testDb = new SQL.Database();

    // Load schema
    const schemaPath = path.join(__dirname, '../../database/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    // Execute schema
    testDb.exec(schema);

    return testDb;
}

/**
 * Get the test database instance
 */
function getTestDb() {
    if (!testDb) {
        throw new Error('Test database not initialized. Call initTestDatabase() first.');
    }
    return testDb;
}

/**
 * Execute a query on test database
 */
function query(sql, params = []) {
    const db = getTestDb();
    const stmt = db.prepare(sql);
    stmt.bind(params);

    const results = [];
    while (stmt.step()) {
        results.push(stmt.getAsObject());
    }
    stmt.free();

    return results;
}

/**
 * Execute a query and return first row
 */
function queryOne(sql, params = []) {
    const results = query(sql, params);
    return results.length > 0 ? results[0] : null;
}

/**
 * Execute a statement (INSERT, UPDATE, DELETE)
 */
function execute(sql, params = []) {
    const db = getTestDb();
    const stmt = db.prepare(sql);
    stmt.bind(params);
    stmt.step();
    stmt.free();

    return db.exec('SELECT last_insert_rowid() as id')[0]?.values[0]?.[0] || null;
}

/**
 * Clean up test database
 */
function cleanupTestDatabase() {
    if (testDb) {
        testDb.close();
        testDb = null;
    }
}

/**
 * Seed test data
 */
async function seedTestData() {
    // Add test products
    execute(`
    INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, ['PROD001', 'Wireless Mouse', 'Electronics', 'Logitech', 'PCS', 50, 30, 45, 12, 10]);

    execute(`
    INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, ['PROD002', 'Office Chair', 'Furniture', 'Steelcase', 'PCS', 120, 80, 110, 12, 5]);

    execute(`
    INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, ['PROD003', 'Coffee Mug', 'Kitchenware', 'CeramicsCo', 'PCS', 150, 100, 140, 18, 15]);

    // Add inventory
    const product1 = queryOne('SELECT id FROM products WHERE code = ?', ['PROD001']);
    const product2 = queryOne('SELECT id FROM products WHERE code = ?', ['PROD002']);
    const product3 = queryOne('SELECT id FROM products WHERE code = ?', ['PROD003']);

    execute(`
    INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
    VALUES (?, ?, ?, ?)
  `, [product1.id, 'BATCH001', '2026-12-31', 100]);

    execute(`
    INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
    VALUES (?, ?, ?, ?)
  `, [product2.id, 'BATCH002', '2026-06-30', 50]);

    execute(`
    INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
    VALUES (?, ?, ?, ?)
  `, [product3.id, 'BATCH003', '2027-03-15', 75]);

    // Add test customers
    execute(`
    INSERT INTO customers (code, name, phone, email, address, city, credit_limit, opening_balance, current_balance)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, ['CUST001', 'John Doe', '9876543210', 'john@example.com', '123 Main St', 'Mumbai', 50000, 0, 0]);

    execute(`
    INSERT INTO customers (code, name, phone, email, address, city, credit_limit, opening_balance, current_balance)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, ['CUST002', 'Jane Smith', '9876543211', 'jane@example.com', '456 Park Ave', 'Delhi', 30000, 0, 0]);

    // Add test suppliers
    execute(`
    INSERT INTO suppliers (code, name, phone, email, address, city, gst_no)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, ['SUPP001', 'Global Supply Co', '9876543220', 'info@globalsupply.com', '789 Supply St', 'Bangalore', '29ABCDE1234F1Z5']);

    execute(`
    INSERT INTO suppliers (code, name, phone, email, address, city, gst_no)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, ['SUPP002', 'Apex Distributors', '9876543221', 'contact@apexdist.com', '321 Dist Rd', 'Chennai', '33XYZAB5678G2W6']);
}

/**
 * Clear all data from tables
 */
function clearAllData() {
    const tables = [
        'payment_entries',
        'sale_items',
        'sales',
        'purchase_items',
        'purchases',
        'ledger',
        'inventory',
        'products',
        'customers',
        'suppliers',
        'audit_log'
    ];

    tables.forEach(table => {
        execute(`DELETE FROM ${table}`);
    });
}

module.exports = {
    initTestDatabase,
    getTestDb,
    query,
    queryOne,
    execute,
    cleanupTestDatabase,
    seedTestData,
    clearAllData
};
