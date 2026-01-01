const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

let db = null;
let SQL = null;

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

// Save database to file
function saveDatabase() {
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
        const result = db.exec("PRAGMA table_info(users)");
        const columns = result[0].values.map(v => v[1]);

        if (!columns.includes('email')) {
            console.log('Migrating: Adding email to users table...');
            db.run("ALTER TABLE users ADD COLUMN email TEXT");
        }

        if (!columns.includes('phone')) {
            console.log('Migrating: Adding phone to users table...');
            db.run("ALTER TABLE users ADD COLUMN phone TEXT");
        }

        if (!columns.includes('profile_picture')) {
            console.log('Migrating: Adding profile_picture to users table...');
            db.run("ALTER TABLE users ADD COLUMN profile_picture TEXT");
        }

        saveDatabase();
    } catch (error) {
        console.error('Migration error:', error);
    }
}

function execute(sql, params = []) {
    try {
        db.run(sql, params);
        saveDatabase(); // Auto-save after each write

        return {
            lastInsertRowid: db.exec('SELECT last_insert_rowid() as id')[0].values[0][0],
            changes: db.getRowsModified()
        };
    } catch (error) {
        console.error('Execute error:', error);
        throw error;
    }
}

// Transaction support
function transaction(callback) {
    try {
        db.run('BEGIN TRANSACTION');
        const result = callback();
        db.run('COMMIT');
        saveDatabase();
        return result;
    } catch (error) {
        db.run('ROLLBACK');
        console.error('Transaction error:', error);
        throw error;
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
        const backupPath = path.join(backupDir, `davaw_backup_${timestamp}.db`);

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
        saveDatabase();
        db.close();
        console.log('✓ Database connection closed');
    }
}

module.exports = {
    setupDatabase,
    getDatabase: () => ({ db, query, queryOne, execute, transaction, saveDatabase }),
    query,
    queryOne,
    execute,
    transaction,
    backupDatabase,
    closeDatabase,
    getDb: () => db
};
