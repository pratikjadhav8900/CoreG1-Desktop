const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

async function inspect() {
    const SQL = await initSqlJs();
    
    // Resolve paths
    const dbPaths = [
        path.join(__dirname, 'coreg1.db'),
        path.join(process.env.APPDATA || '', 'coreg1-desktop', 'coreg1.db')
    ];
    
    for (const dbPath of dbPaths) {
        console.log(`Checking database at: ${dbPath}`);
        if (!fs.existsSync(dbPath)) {
            console.log(`File does not exist.`);
            continue;
        }
        
        try {
            const buffer = fs.readFileSync(dbPath);
            const db = new SQL.Database(buffer);
            
            console.log('--- Table counts ---');
            const tables = ['users', 'suppliers', 'products', 'inventory', 'purchases', 'purchase_items', 'sales', 'sale_items', 'customers'];
            for (const table of tables) {
                try {
                    const res = db.exec(`SELECT COUNT(*) as count FROM ${table}`);
                    const count = res[0].values[0][0];
                    console.log(`  ${table}: ${count}`);
                } catch (e) {
                    console.log(`  ${table}: Error - ${e.message}`);
                }
            }
            db.close();
        } catch (err) {
            console.error(`Error reading database: ${err.message}`);
        }
        console.log('');
    }
}

inspect();
