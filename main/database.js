const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

let db = null;
let SQL = null;
let inTransaction = false;
let saveTimer = null;

// Get database path
function getDatabasePath() {
    const userDataPath = app.getPath('userData');
    return path.join(userDataPath, 'coreg1.db');
}

// Get schema path
function getSchemaPath() {
    return path.join(__dirname, '../database/schema.sql');
}

// Initialize database
async function setupDatabase() {
    try {
        const dbPath = getDatabasePath();
        const schemaPath = getSchemaPath();

        // Initialize SQL.js
        SQL = await initSqlJs();

        // Check if database exists
        const dbExists = fs.existsSync(dbPath);

        if (dbExists) {
            // Load existing database
            const buffer = fs.readFileSync(dbPath);
            db = new SQL.Database(buffer);
            console.log(`✓ Database loaded from: ${dbPath}`);
        } else {
            // Create new database
            db = new SQL.Database();
            console.log('Creating new database...');

            // Load and execute schema
            const schema = fs.readFileSync(schemaPath, 'utf8');
            db.exec(schema);
            console.log('✓ Database schema created successfully');

            // Insert default data
            await insertDefaultData();

            // Save database to file
            saveDatabase();
        }

        // Enable foreign keys
        db.run('PRAGMA foreign_keys = ON');

        // Check for internal migrations (new columns)
        await runInternalMigrations();

        return db;
    } catch (error) {
        console.error('Database setup error:', error);
        throw error;
    }
}

// Flush database to disk immediately (use for app close / backup)
function flushDatabase() {
    if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
    }
    try {
        const dbPath = getDatabasePath();
        const data = db.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(dbPath, buffer);
    } catch (error) {
        console.error('Error saving database:', error);
        throw error;
    }
}

// Debounced save – batches rapid writes into a single disk flush
function saveDatabase() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        saveTimer = null;
        try {
            const dbPath = getDatabasePath();
            const data = db.export();
            const buffer = Buffer.from(data);
            fs.writeFileSync(dbPath, buffer);
        } catch (error) {
            console.error('Error saving database (deferred):', error);
        }
    }, 500);
}

// Insert default data
async function insertDefaultData() {
    try {
        db.run(`
      INSERT INTO users (username, password, full_name, role, is_active, email, phone)
      VALUES ('admin', 'admin123', 'Administrator', 'admin', 1, 'admin@coreg1.com', '+91 0000000000')
    `);

        console.log('✓ Default user created (username: admin, password: admin123)');
        saveDatabase();
    } catch (error) {
        console.error('Error inserting default data:', error);
    }
}

// Query methods
function query(sql, params = []) {
    try {
        const stmt = db.prepare(sql);
        stmt.bind(params);

        const results = [];
        while (stmt.step()) {
            results.push(stmt.getAsObject());
        }
        stmt.free();

        return results;
    } catch (error) {
        console.error('Query error:', error);
        throw error;
    }
}

function queryOne(sql, params = []) {
    try {
        const stmt = db.prepare(sql);
        stmt.bind(params);

        let result = null;
        if (stmt.step()) {
            result = stmt.getAsObject();
        }
        stmt.free();

        return result;
    } catch (error) {
        console.error('Query error:', error);
        throw error;
    }
}

// Run internal migrations for schema updates
async function runInternalMigrations() {
    try {
        // Check if users table has email column
        const usersResult = db.exec("PRAGMA table_info(users)");
        const usersColumns = usersResult[0].values.map(v => v[1]);

        if (!usersColumns.includes('email')) {
            console.log('Migrating: Adding email to users table...');
            db.run("ALTER TABLE users ADD COLUMN email TEXT");
        }

        if (!usersColumns.includes('phone')) {
            console.log('Migrating: Adding phone to users table...');
            db.run("ALTER TABLE users ADD COLUMN phone TEXT");
        }

        if (!usersColumns.includes('profile_picture')) {
            console.log('Migrating: Adding profile_picture to users table...');
            db.run("ALTER TABLE users ADD COLUMN profile_picture TEXT");
        }

        // Check if customers table has food_license_no column
        const customersResult = db.exec("PRAGMA table_info(customers)");
        if (customersResult && customersResult.length > 0) {
            const customersColumns = customersResult[0].values.map(v => v[1]);
            if (!customersColumns.includes('food_license_no')) {
                console.log('Migrating: Adding food_license_no to customers table...');
                db.run("ALTER TABLE customers ADD COLUMN food_license_no TEXT");
            }
        }

        // Check if sales table has new payment tracking columns
        const salesResult = db.exec("PRAGMA table_info(sales)");
        const salesColumns = salesResult[0].values.map(v => v[1]);

        if (!salesColumns.includes('payment_type')) {
            console.log('Migrating: Adding payment_type to sales table...');
            db.run("ALTER TABLE sales ADD COLUMN payment_type TEXT DEFAULT 'CASH'");
        }

        if (!salesColumns.includes('delivery_status')) {
            console.log('Migrating: Adding delivery_status to sales table...');
            db.run("ALTER TABLE sales ADD COLUMN delivery_status TEXT DEFAULT 'DELIVERED'");
        }

        if (!salesColumns.includes('cash_received_status')) {
            console.log('Migrating: Adding cash_received_status to sales table...');
            db.run("ALTER TABLE sales ADD COLUMN cash_received_status TEXT DEFAULT 'RECEIVED'");
        }

        if (!salesColumns.includes('cash_received_date')) {
            console.log('Migrating: Adding cash_received_date to sales table...');
            db.run("ALTER TABLE sales ADD COLUMN cash_received_date DATE");
        }

        if (!salesColumns.includes('cheque_no')) {
            console.log('Migrating: Adding cheque_no to sales table...');
            db.run("ALTER TABLE sales ADD COLUMN cheque_no TEXT");
        }

        if (!salesColumns.includes('cheque_date')) {
            console.log('Migrating: Adding cheque_date to sales table...');
            db.run("ALTER TABLE sales ADD COLUMN cheque_date DATE");
        }

        if (!salesColumns.includes('cheque_bank')) {
            console.log('Migrating: Adding cheque_bank to sales table...');
            db.run("ALTER TABLE sales ADD COLUMN cheque_bank TEXT");
        }

        if (!salesColumns.includes('referred_by')) {
            console.log('Migrating: Adding referred_by to sales table...');
            db.run("ALTER TABLE sales ADD COLUMN referred_by TEXT");
        }

        if (!salesColumns.includes('referral_share')) {
            console.log('Migrating: Adding referral_share to sales table...');
            db.run("ALTER TABLE sales ADD COLUMN referral_share REAL DEFAULT 0");
        }

        // Check if purchase_items table has margin_percent and sale_rate columns
        const piResult = db.exec("PRAGMA table_info(purchase_items)");
        const piColumns = piResult[0].values.map(v => v[1]);

        if (!piColumns.includes('margin_percent')) {
            console.log('Migrating: Adding margin_percent to purchase_items table...');
            db.run("ALTER TABLE purchase_items ADD COLUMN margin_percent REAL DEFAULT 0");
        }

        if (!piColumns.includes('sale_rate')) {
            console.log('Migrating: Adding sale_rate to purchase_items table...');
            db.run("ALTER TABLE purchase_items ADD COLUMN sale_rate REAL DEFAULT 0");
        }

        // Check if products table has HSN code and UQC columns
        const productsResult = db.exec("PRAGMA table_info(products)");
        const productsColumns = productsResult[0].values.map(v => v[1]);

        if (!productsColumns.includes('hsn_code')) {
            console.log('Migrating: Adding hsn_code to products table...');
            db.run("ALTER TABLE products ADD COLUMN hsn_code TEXT");
        }

        if (!productsColumns.includes('uqc')) {
            console.log('Migrating: Adding uqc to products table...');
            db.run("ALTER TABLE products ADD COLUMN uqc TEXT DEFAULT 'NOS'");
        }

        // Check if payment_entries table exists
        const tablesResult = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='payment_entries'");
        if (!tablesResult || tablesResult.length === 0 || tablesResult[0].values.length === 0) {
            console.log('Migrating: Creating payment_entries table...');
            db.run(`
                CREATE TABLE IF NOT EXISTS payment_entries (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    sale_id INTEGER NOT NULL,
                    entry_type TEXT NOT NULL,
                    amount REAL NOT NULL,
                    entry_date DATE NOT NULL,
                    cheque_no TEXT,
                    cheque_date DATE,
                    bank_name TEXT,
                    remarks TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
                )
            `);
            db.run("CREATE INDEX idx_payment_entries_sale ON payment_entries(sale_id)");
            db.run("CREATE INDEX idx_payment_entries_date ON payment_entries(entry_date)");
        }

        // Check if expenses table exists
        const expensesTableResult = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='expenses'");
        if (!expensesTableResult || expensesTableResult.length === 0 || expensesTableResult[0].values.length === 0) {
            console.log('Migrating: Creating expenses table...');
            db.run(`
                CREATE TABLE IF NOT EXISTS expenses (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    expense_date DATE NOT NULL,
                    category TEXT NOT NULL,
                    description TEXT,
                    amount REAL NOT NULL,
                    payment_mode TEXT DEFAULT 'CASH',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `);
            db.run("CREATE INDEX idx_expenses_date ON expenses(expense_date)");
            db.run("CREATE INDEX idx_expenses_category ON expenses(category)");
        }

        // Alternative Unit & Conversion Factor Migrations
        const productsResultInfo = db.exec("PRAGMA table_info(products)");
        const productsUomColumns = productsResultInfo[0].values.map(v => v[1]);
        if (!productsUomColumns.includes('alternative_unit')) {
            console.log('Migrating: Adding alternative_unit to products table...');
            db.run("ALTER TABLE products ADD COLUMN alternative_unit TEXT");
        }
        if (!productsUomColumns.includes('conversion_factor')) {
            console.log('Migrating: Adding conversion_factor to products table...');
            db.run("ALTER TABLE products ADD COLUMN conversion_factor REAL DEFAULT 1");
        }

        const saleItemsResultInfo = db.exec("PRAGMA table_info(sale_items)");
        const saleItemsColumns = saleItemsResultInfo[0].values.map(v => v[1]);
        if (!saleItemsColumns.includes('unit')) {
            console.log('Migrating: Adding unit to sale_items table...');
            db.run("ALTER TABLE sale_items ADD COLUMN unit TEXT");
        }
        if (!saleItemsColumns.includes('conversion_factor')) {
            console.log('Migrating: Adding conversion_factor to sale_items table...');
            db.run("ALTER TABLE sale_items ADD COLUMN conversion_factor REAL DEFAULT 1");
        }

        // Fix any existing negative inventory quantities (data integrity repair)
        const negativeInventory = db.exec("SELECT COUNT(*) as cnt FROM inventory WHERE quantity < 0");
        if (negativeInventory && negativeInventory[0] && negativeInventory[0].values[0][0] > 0) {
            console.log('Migrating: Fixing negative inventory quantities...');
            db.run("UPDATE inventory SET quantity = 0 WHERE quantity < 0");
        }

        saveDatabase();

    } catch (error) {
        console.error('Migration error:', error);
    }
}

function execute(sql, params = []) {
    try {
        db.run(sql, params);

        // Get last insert ID using queryOne which is safe
        const res = queryOne('SELECT last_insert_rowid() as id');
        const lastId = res ? res.id : 0;

        // Only save if we're not in a transaction
        if (!inTransaction) {
            saveDatabase();
        }

        return {
            lastInsertRowid: lastId,
            changes: db.getRowsModified()
        };
    } catch (error) {
        console.error('Execute error:', error);
        throw error;
    }
}

// Transaction support
function transaction(callback) {
    if (inTransaction) {
        return callback();
    }

    inTransaction = true;
    try {
        console.log('BEGIN TRANSACTION');
        db.run('BEGIN TRANSACTION');
        const result = callback();
        console.log('COMMIT');
        db.run('COMMIT');
        return result;
    } catch (error) {
        console.error('Transaction Error caught, rolling back:', error.message);
        try {
            db.run('ROLLBACK');
        } catch (rollbackError) {
            console.error('Rollback error (transaction likely already closed):', rollbackError.message);
        }
        throw error;
    } finally {
        inTransaction = false;
        saveDatabase();
    }
}

// Backup database
function backupDatabase() {
    try {
        const dbPath = getDatabasePath();
        const backupDir = path.join(app.getPath('userData'), 'backups');

        // Create backup directory if it doesn't exist
        if (!fs.existsSync(backupDir)) {
            fs.mkdirSync(backupDir, { recursive: true });
        }

        const timestamp = new Date().toISOString().replace(/:/g, '-').split('.')[0];
        const backupPath = path.join(backupDir, `coreg1_backup_${timestamp}.db`);

        // Copy database file
        if (fs.existsSync(dbPath)) {
            fs.copyFileSync(dbPath, backupPath);
            console.log(`✓ Database backed up to: ${backupPath}`);
            return backupPath;
        }
    } catch (error) {
        console.error('Backup error:', error);
        throw error;
    }
}

// Close database
function closeDatabase() {
    if (db) {
        flushDatabase(); // Force immediate flush before closing
        db.close();
        console.log('✓ Database connection closed');
    }
}

module.exports = {
    setupDatabase,
    getDatabase: () => ({ db, query, queryOne, execute, transaction, saveDatabase, flushDatabase }),
    query,
    queryOne,
    execute,
    transaction,
    backupDatabase,
    closeDatabase,
    flushDatabase,
    getDb: () => db
};
