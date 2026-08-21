const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const SUPPLIERS = [
    { code: 'SUP001', name: 'Apex Retail Solutions', phone: '9876543210', email: 'sales@apexretail.com', address: 'Mumbai, Maharashtra', city: 'Mumbai', state: 'Maharashtra', pincode: '400001', gst_no: '27AAAAAC1234A1Z' },
    { code: 'SUP002', name: 'Global Trade Distributors', phone: '9876543211', email: 'sales@globaltrade.com', address: 'Vadodara, Gujarat', city: 'Vadodara', state: 'Gujarat', pincode: '390001', gst_no: '24AAAAAS1234A1Z' },
    { code: 'SUP003', name: 'Prime Goods Supply', phone: '9876543212', email: 'sales@primegoods.com', address: 'Bandra, Mumbai', city: 'Mumbai', state: 'Maharashtra', pincode: '400051', gst_no: '27AAAAAA1234A1Z' },
    { code: 'SUP004', name: 'Zenith Logistics', phone: '9876543213', email: 'sales@zenithlog.com', address: 'Hyderabad, Telangana', city: 'Hyderabad', state: 'Telangana', pincode: '500034', gst_no: '36AAAAAD1234A1Z' },
    { code: 'SUP005', name: 'Vantage Wholesale', phone: '9876543214', email: 'sales@vantagewholesale.com', address: 'Pune, Maharashtra', city: 'Pune', state: 'Maharashtra', pincode: '411001', gst_no: '27AAAAAL1234A1Z' },
    { code: 'SUP006', name: 'Falcon Merchandise', phone: '9876543215', email: 'sales@falconmerch.com', address: 'Nashik, Maharashtra', city: 'Nashik', state: 'Maharashtra', pincode: '422001', gst_no: '27AAAAAG1234A1Z' },
    { code: 'SUP007', name: 'Summit Trading Co', phone: '9876543216', email: 'sales@summittrading.com', address: 'New Delhi, Delhi', city: 'Delhi', state: 'Delhi', pincode: '110001', gst_no: '07AAAAAM1234A1Z' },
    { code: 'SUP008', name: 'Pinnacle Supplies', phone: '9876543217', email: 'sales@pinnacle.com', address: 'Patna, Bihar', city: 'Patna', state: 'Bihar', pincode: '800001', gst_no: '10AAAAAA1234A1Z' }
];

const CUSTOMERS = [
    { code: 'CUST001', name: 'Walk-in Customer', phone: '', email: '', address: '', city: '', state: '', pincode: '', gst_no: '', credit_limit: 0, opening_balance: 0 },
    { code: 'CUST002', name: 'John Doe', phone: '9812345670', email: 'john@example.com', address: '123 Main St', city: 'Mumbai', state: 'Maharashtra', pincode: '400002', gst_no: '', credit_limit: 10000, opening_balance: 0 },
    { code: 'CUST003', name: 'Jane Smith', phone: '9812345671', email: 'jane@example.com', address: '456 Oak Rd', city: 'Pune', state: 'Maharashtra', pincode: '411002', gst_no: '', credit_limit: 15000, opening_balance: 500 },
    { code: 'CUST004', name: 'Rakesh Sharma', phone: '9812345672', email: 'rakesh@example.com', address: '789 Pine Ave', city: 'Delhi', state: 'Delhi', pincode: '110002', gst_no: '07BBBBB1234B1Z', credit_limit: 50000, opening_balance: 0 },
    { code: 'CUST005', name: 'Priya Patel', phone: '9812345673', email: 'priya@example.com', address: '321 Maple Dr', city: 'Vadodara', state: 'Gujarat', pincode: '390002', gst_no: '', credit_limit: 8000, opening_balance: -200 },
    { code: 'CUST006', name: 'Amit Verma', phone: '9812345674', email: 'amit@example.com', address: '654 Cedar Ln', city: 'Hyderabad', state: 'Telangana', pincode: '500002', gst_no: '', credit_limit: 12000, opening_balance: 0 }
];

const PRODUCTS = [
    // Apex Retail (SUP1)
    { code: 'PRD001', name: 'Wireless Mouse', category: 'Electronics', manufacturer: 'Logitech', unit: 'PCS', mrp: 165, purchase_rate: 120, sale_rate: 160, gst_rate: 12, reorder_level: 10, hsn_code: '847160', barcode: '8901117101111', supplierIndex: 0 },
    { code: 'PRD002', name: 'Mechanical Keyboard', category: 'Electronics', manufacturer: 'Keychron', unit: 'PCS', mrp: 250, purchase_rate: 180, sale_rate: 240, gst_rate: 12, reorder_level: 15, hsn_code: '847160', barcode: '8901117101112', supplierIndex: 0 },
    { code: 'PRD003', name: 'USB-C Hub', category: 'Electronics', manufacturer: 'Anker', unit: 'PCS', mrp: 52, purchase_rate: 35, sale_rate: 50, gst_rate: 12, reorder_level: 20, hsn_code: '847160', barcode: '8901117101113', supplierIndex: 0 },
    
    // Global Trade (SUP2)
    { code: 'PRD004', name: 'Notebook A5', category: 'Stationery', manufacturer: 'Moleskine', unit: 'PCS', mrp: 135, purchase_rate: 95, sale_rate: 130, gst_rate: 18, reorder_level: 10, hsn_code: '482010', barcode: '8901117101114', supplierIndex: 1 },
    { code: 'PRD005', name: 'Gel Pen Pack', category: 'Stationery', manufacturer: 'Pilot', unit: 'PCS', mrp: 320, purchase_rate: 220, sale_rate: 310, gst_rate: 18, reorder_level: 8, hsn_code: '960810', barcode: '8901117101115', supplierIndex: 1 },
    { code: 'PRD006', name: 'Desk Organizer', category: 'Stationery', manufacturer: 'OfficePlus', unit: 'PCS', mrp: 160, purchase_rate: 110, sale_rate: 155, gst_rate: 12, reorder_level: 25, hsn_code: '392610', barcode: '8901117101116', supplierIndex: 1 },
    
    // Prime Goods (SUP3)
    { code: 'PRD007', name: 'Stainless Steel Bottle', category: 'Housewares', manufacturer: 'HydroFlask', unit: 'PCS', mrp: 150, purchase_rate: 105, sale_rate: 145, gst_rate: 12, reorder_level: 10, hsn_code: '732393', barcode: '8901117101117', supplierIndex: 2 },
    { code: 'PRD008', name: 'Ceramic Coffee Mug', category: 'Housewares', manufacturer: 'CeramicsCo', unit: 'PCS', mrp: 740, purchase_rate: 550, sale_rate: 720, gst_rate: 12, reorder_level: 5, hsn_code: '691200', barcode: '8901117101118', supplierIndex: 2 },
    { code: 'PRD009', name: 'Food Storage Containers', category: 'Housewares', manufacturer: 'Tupperware', unit: 'PCS', mrp: 225, purchase_rate: 160, sale_rate: 220, gst_rate: 12, reorder_level: 10, hsn_code: '392410', barcode: '8901117101119', supplierIndex: 2 },
    
    // Zenith Logistics (SUP4)
    { code: 'PRD010', name: 'Ergonomic Office Chair', category: 'Office Supplies', manufacturer: 'Steelcase', unit: 'PCS', mrp: 68, purchase_rate: 45, sale_rate: 65, gst_rate: 12, reorder_level: 30, hsn_code: '940330', barcode: '8901117101120', supplierIndex: 3 },
    { code: 'PRD011', name: 'LED Desk Lamp', category: 'Office Supplies', manufacturer: 'Philips', unit: 'PCS', mrp: 110, purchase_rate: 75, sale_rate: 105, gst_rate: 12, reorder_level: 20, hsn_code: '940520', barcode: '8901117101121', supplierIndex: 3 },
    { code: 'PRD012', name: 'Whiteboard 3x4', category: 'Office Supplies', manufacturer: 'Quartet', unit: 'PCS', mrp: 80, purchase_rate: 55, sale_rate: 78, gst_rate: 12, reorder_level: 15, hsn_code: '961000', barcode: '8901117101122', supplierIndex: 3 },
    
    // Vantage Wholesale (SUP5)
    { code: 'PRD013', name: 'Non-stick Frying Pan', category: 'Kitchen', manufacturer: 'T-fal', unit: 'PCS', mrp: 130, purchase_rate: 90, sale_rate: 125, gst_rate: 12, reorder_level: 25, hsn_code: '761510', barcode: '8901117101123', supplierIndex: 4 },
    { code: 'PRD014', name: 'Chef Knife 8-inch', category: 'Kitchen', manufacturer: 'Wusthof', unit: 'PCS', mrp: 165, purchase_rate: 115, sale_rate: 160, gst_rate: 12, reorder_level: 20, hsn_code: '821192', barcode: '8901117101124', supplierIndex: 4 },
    { code: 'PRD015', name: 'Digital Kitchen Scale', category: 'Kitchen', manufacturer: 'Ozeri', unit: 'PCS', mrp: 330, purchase_rate: 240, sale_rate: 320, gst_rate: 12, reorder_level: 8, hsn_code: '842310', barcode: '8901117101125', supplierIndex: 4 },
    
    // Falcon Merchandise (SUP6)
    { code: 'PRD016', name: 'Cotton T-Shirt', category: 'Apparels', manufacturer: 'Gildan', unit: 'PCS', mrp: 120, purchase_rate: 80, sale_rate: 115, gst_rate: 12, reorder_level: 20, hsn_code: '610910', barcode: '8901117101126', supplierIndex: 5 },
    { code: 'PRD017', name: 'Denim Jeans', category: 'Apparels', manufacturer: 'Levi\'s', unit: 'PCS', mrp: 155, purchase_rate: 110, sale_rate: 150, gst_rate: 18, reorder_level: 15, hsn_code: '620342', barcode: '8901117101127', supplierIndex: 5 },
    { code: 'PRD018', name: 'Windbreaker Jacket', category: 'Apparels', manufacturer: 'Patagonia', unit: 'PCS', mrp: 620, purchase_rate: 450, sale_rate: 600, gst_rate: 12, reorder_level: 5, hsn_code: '620140', barcode: '8901117101128', supplierIndex: 5 },
    
    // Summit Trading (SUP7)
    { code: 'PRD019', name: 'Screwdriver Set', category: 'Tools', manufacturer: 'Stanley', unit: 'PCS', mrp: 220, purchase_rate: 150, sale_rate: 210, gst_rate: 12, reorder_level: 10, hsn_code: '820540', barcode: '8901117101129', supplierIndex: 6 },
    { code: 'PRD020', name: 'Cordless Drill', category: 'Tools', manufacturer: 'DEWALT', unit: 'PCS', mrp: 65, purchase_rate: 40, sale_rate: 60, gst_rate: 12, reorder_level: 15, hsn_code: '846721', barcode: '8901117101130', supplierIndex: 6 },
    { code: 'PRD021', name: 'Tape Measure 25ft', category: 'Tools', manufacturer: 'Stanley', unit: 'PCS', mrp: 45, purchase_rate: 30, sale_rate: 42, gst_rate: 12, reorder_level: 30, hsn_code: '901780', barcode: '8901117101131', supplierIndex: 6 },
    
    // Pinnacle Supplies (SUP8)
    { code: 'PRD022', name: 'Backpack 25L', category: 'Accessories', manufacturer: 'Jansport', unit: 'PCS', mrp: 200, purchase_rate: 140, sale_rate: 195, gst_rate: 12, reorder_level: 25, hsn_code: '420292', barcode: '8901117101132', supplierIndex: 7 },
    { code: 'PRD023', name: 'Leather Wallet', category: 'Accessories', manufacturer: 'Fossil', unit: 'PCS', mrp: 190, purchase_rate: 130, sale_rate: 185, gst_rate: 12, reorder_level: 20, hsn_code: '420231', barcode: '8901117101133', supplierIndex: 7 },
    { code: 'PRD024', name: 'Polarized Sunglasses', category: 'Accessories', manufacturer: 'Oakley', unit: 'PCS', mrp: 140, purchase_rate: 95, sale_rate: 135, gst_rate: 12, reorder_level: 20, hsn_code: '900410', barcode: '8901117101134', supplierIndex: 7 }
];

const EXPENSES = [
    { category: 'Rent', description: 'Shop Monthly Rent', amount: 25000, date: '2026-06-01', payment_mode: 'UPI' },
    { category: 'Electricity', description: 'MSEB Electricity Bill', amount: 4800, date: '2026-06-05', payment_mode: 'UPI' },
    { category: 'Salaries', description: 'Staff Salaries', amount: 15000, date: '2026-06-10', payment_mode: 'CASH' },
    { category: 'Rent', description: 'Shop Monthly Rent', amount: 25000, date: '2026-07-01', payment_mode: 'UPI' },
    { category: 'Electricity', description: 'MSEB Electricity Bill', amount: 5200, date: '2026-07-07', payment_mode: 'UPI' },
    { category: 'Salaries', description: 'Staff Salaries', amount: 15000, date: '2026-07-10', payment_mode: 'CASH' },
    { category: 'Rent', description: 'Shop Monthly Rent', amount: 25000, date: '2026-08-01', payment_mode: 'UPI' },
    { category: 'Electricity', description: 'MSEB Electricity Bill', amount: 4900, date: '2026-08-05', payment_mode: 'UPI' },
    { category: 'Salaries', description: 'Staff Salaries', amount: 15000, date: '2026-08-08', payment_mode: 'CASH' }
];

// Random helpers
function randomChoice(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Generate dates between two dates
function generateRandomDate(start, end) {
    const dStart = new Date(start).getTime();
    const dEnd = new Date(end).getTime();
    const randTime = dStart + Math.random() * (dEnd - dStart);
    return new Date(randTime).toISOString().split('T')[0];
}

async function seed() {
    const SQL = await initSqlJs();
    
    const schemaPath = path.join(__dirname, 'schema.sql');
    if (!fs.existsSync(schemaPath)) {
        console.error(`Schema file not found at ${schemaPath}! Make sure you are running from workspace root.`);
        return;
    }
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    const dbPaths = [
        path.join(__dirname, 'coreg1.db'),
        path.join(process.env.APPDATA || '', 'coreg1-desktop', 'coreg1.db')
    ];
    
    for (const dbPath of dbPaths) {
        console.log(`\n========================================`);
        console.log(`Processing database: ${dbPath}`);
        
        // Ensure parent directory exists
        const dir = path.dirname(dbPath);
        if (!fs.existsSync(dir)) {
            console.log(`Directory ${dir} does not exist. Creating...`);
            fs.mkdirSync(dir, { recursive: true });
        }
        
        // Backup if it exists
        if (fs.existsSync(dbPath)) {
            const backupPath = dbPath + '.bak';
            fs.copyFileSync(dbPath, backupPath);
            console.log(`✓ Backup created at: ${backupPath}`);
        } else {
            console.log(`Database file does not exist. Creating new database...`);
        }
        
        let db = null;
        try {
            if (fs.existsSync(dbPath)) {
                const buffer = fs.readFileSync(dbPath);
                db = new SQL.Database(buffer);
            } else {
                db = new SQL.Database();
            }
            
            // Execute schema statement-by-statement to tolerate already existing structures
            console.log('Applying schema database structure (tolerant)...');
            const statements = schema.split(';').map(s => s.trim()).filter(s => s.length > 0);
            for (const stmt of statements) {
                try {
                    db.run(stmt);
                } catch (e) {
                    if (!e.message.includes('already exists') && !e.message.includes('duplicate')) {
                        // Log unexpected schema errors
                        console.log(`Note: ${e.message} (when running: ${stmt})`);
                    }
                }
            }
            
            db.run('PRAGMA foreign_keys = OFF');
            
            // Clean tables
            console.log('Cleaning existing tables...');
            const tables = ['sale_items', 'sales', 'purchase_items', 'purchases', 'inventory', 'products', 'suppliers', 'ledger', 'payment_entries', 'expenses', 'customers'];
            for (const table of tables) {
                try {
                    db.run(`DELETE FROM ${table}`);
                } catch (e) {
                    console.log(`Error cleaning table ${table}: ${e.message}`);
                }
            }
            try {
                db.run(`DELETE FROM sqlite_sequence WHERE name IN ('suppliers', 'products', 'inventory', 'customers', 'sales', 'sale_items', 'purchases', 'purchase_items', 'ledger', 'payment_entries', 'expenses')`);
            } catch (e) {}

            // Ensure default admin user exists
            const userCountRes = db.exec("SELECT COUNT(*) FROM users");
            if (userCountRes[0] && userCountRes[0].values[0][0] === 0) {
                console.log('Inserting default admin user...');
                db.run(`
                    INSERT INTO users (username, password, full_name, role, is_active, email, phone)
                    VALUES ('admin', 'admin123', 'Administrator', 'admin', 1, 'admin@coreg1.com', '+91 0000000000')
                `);
            }
            
            // Seed Suppliers
            console.log(`Inserting ${SUPPLIERS.length} suppliers...`);
            const insertSupplierStmt = db.prepare(`
                INSERT INTO suppliers (code, name, phone, email, address, city, state, pincode, gst_no, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
            `);
            for (const sup of SUPPLIERS) {
                insertSupplierStmt.run([sup.code, sup.name, sup.phone, sup.email, sup.address, sup.city, sup.state, sup.pincode, sup.gst_no]);
            }
            insertSupplierStmt.free();
            
            // Seed Customers
            console.log(`Inserting ${CUSTOMERS.length} customers...`);
            const insertCustomerStmt = db.prepare(`
                INSERT INTO customers (code, name, phone, email, address, city, state, pincode, gst_no, credit_limit, opening_balance, current_balance, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)
            `);
            for (const cust of CUSTOMERS) {
                insertCustomerStmt.run([cust.code, cust.name, cust.phone, cust.email, cust.address, cust.city, cust.state, cust.pincode, cust.gst_no, cust.credit_limit, cust.opening_balance]);
            }
            insertCustomerStmt.free();
            
            // Seed Products
            console.log(`Inserting ${PRODUCTS.length} products...`);
            const insertProductStmt = db.prepare(`
                INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level, barcode, hsn_code, uqc, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NOS', 1)
            `);
            for (const prod of PRODUCTS) {
                insertProductStmt.run([prod.code, prod.name, prod.category, prod.manufacturer, prod.unit, prod.mrp, prod.purchase_rate, prod.sale_rate, prod.gst_rate, prod.reorder_level, prod.barcode, prod.hsn_code]);
            }
            insertProductStmt.free();
            
            // Fetch inserted products & suppliers from DB to get their IDs
            const insertedProducts = [];
            const prodRes = db.exec("SELECT id, code, purchase_rate, sale_rate, gst_rate, mrp FROM products");
            if (prodRes[0]) {
                for (const row of prodRes[0].values) {
                    const original = PRODUCTS.find(p => p.code === row[1]);
                    insertedProducts.push({
                        id: row[0],
                        code: row[1],
                        purchase_rate: row[2],
                        sale_rate: row[3],
                        gst_rate: row[4],
                        mrp: row[5],
                        supplierIndex: original ? original.supplierIndex : 0
                    });
                }
            }
            
            const insertedSuppliers = [];
            const supRes = db.exec("SELECT id, code, name FROM suppliers");
            if (supRes[0]) {
                for (const row of supRes[0].values) {
                    insertedSuppliers.push({ id: row[0], code: row[1], name: row[2] });
                }
            }
            
            const insertedCustomers = [];
            const custRes = db.exec("SELECT id, code, name, credit_limit, opening_balance FROM customers");
            if (custRes[0]) {
                for (const row of custRes[0].values) {
                    insertedCustomers.push({ id: row[0], code: row[1], name: row[2], credit_limit: row[3], opening_balance: row[4] });
                }
            }
            
            // Seed Purchases (to establish supplier connections and add initial inventory stock)
            console.log('Generating purchases and initial inventory...');
            
            // We do 3 purchases per supplier to buy products over time (May, June, July 2026)
            let purchaseIdCounter = 1;
            let purchaseItemIdCounter = 1;
            const productStockTrack = {}; // Map of productId -> Array of { batch_no, quantity, purchase_rate, sale_rate, expiry_date }
            
            for (let sIndex = 0; sIndex < insertedSuppliers.length; sIndex++) {
                const supplier = insertedSuppliers[sIndex];
                const supplierProducts = insertedProducts.filter(p => p.supplierIndex === sIndex);
                
                // Make 3 separate purchases for each supplier
                const dates = ['2026-05-15', '2026-06-20', '2026-07-25'];
                
                for (let pNum = 0; pNum < dates.length; pNum++) {
                    const pDate = dates[pNum];
                    const invoiceNo = `PUR-${supplier.code}-${pNum + 1}`;
                    
                    let totalAmount = 0;
                    let taxAmount = 0;
                    
                    // Insert purchase record first (we'll update amount later)
                    db.run(`
                        INSERT INTO purchases (id, invoice_no, supplier_id, purchase_date, total_amount, discount, tax_amount, net_amount, payment_status, remarks)
                        VALUES (?, ?, ?, ?, 0, 0, 0, 0, 'PAID', ?)
                    `, [purchaseIdCounter, invoiceNo, supplier.id, pDate, `Initial stock purchase ${pNum + 1}`]);
                    
                    // Add items
                    for (const prod of supplierProducts) {
                        const batchNo = `B${sIndex + 1}${pNum + 1}${randomInt(10, 99)}`;
                        // Purchase quantity
                        const qty = randomInt(50, 150);
                        const rate = prod.purchase_rate;
                        const itemAmount = qty * rate;
                        const itemTax = itemAmount * (prod.gst_rate / 100);
                        
                        totalAmount += itemAmount;
                        taxAmount += itemTax;
                        
                        const expiryDate = `2027-${String(randomInt(6, 12)).padStart(2, '0')}-28`;
                        
                        // We check if purchase_items has margin_percent/sale_rate in schema
                        db.run(`
                            INSERT INTO purchase_items (id, purchase_id, product_id, batch_no, expiry_date, quantity, free_quantity, rate, margin_percent, sale_rate, discount, tax_rate, amount)
                            VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 0, ?, ?)
                        `, [purchaseItemIdCounter++, purchaseIdCounter, prod.id, batchNo, expiryDate, qty, rate, Math.round(((prod.sale_rate - rate)/rate)*100), prod.sale_rate, prod.gst_rate, itemAmount]);
                        
                        // Add to inventory
                        db.run(`
                            INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
                            VALUES (?, ?, ?, ?)
                        `, [prod.id, batchNo, expiryDate, qty]);
                        
                        if (!productStockTrack[prod.id]) {
                            productStockTrack[prod.id] = [];
                        }
                        productStockTrack[prod.id].push({
                            batch_no: batchNo,
                            quantity: qty,
                            purchase_rate: rate,
                            sale_rate: prod.sale_rate,
                            expiry_date: expiryDate
                        });
                    }
                    
                    const netAmount = totalAmount + taxAmount;
                    // Update purchase amounts
                    db.run(`
                        UPDATE purchases 
                        SET total_amount = ?, tax_amount = ?, net_amount = ?
                        WHERE id = ?
                    `, [totalAmount, taxAmount, netAmount, purchaseIdCounter]);
                    
                    purchaseIdCounter++;
                }
            }
            
            // Seed Sales
            console.log('Generating sales transactions...');
            // We want to generate sales distributed over June, July, and August 2026
            const saleStartDate = new Date('2026-06-01').getTime();
            const saleEndDate = new Date('2026-08-10').getTime(); // Current date
            
            const totalSalesToCreate = 45;
            let saleIdCounter = 1;
            let saleItemIdCounter = 1;
            
            // Customer credit tracking to update customer balance
            const customerBalances = {};
            for (const c of insertedCustomers) {
                customerBalances[c.id] = c.opening_balance || 0;
            }
            
            for (let s = 0; s < totalSalesToCreate; s++) {
                // Pick random customer (walk-in is picked 50% of the time)
                let customer = insertedCustomers[0]; // default walk-in
                if (Math.random() > 0.5) {
                    customer = randomChoice(insertedCustomers.slice(1));
                }
                
                // Date
                const saleDate = generateRandomDate('2026-06-01', '2026-08-10');
                const invoiceNo = `INV-${String(saleIdCounter).padStart(6, '0')}`;
                
                // Choose payment mode & type
                // If walk-in, must be CASH/UPI/CARD, never CREDIT
                // If credit-capable customer, 40% chance of CREDIT
                let paymentMode = randomChoice(['CASH', 'UPI', 'CARD']);
                let paymentType = 'CASH';
                let paymentStatus = 'PAID';
                
                if (customer.id !== insertedCustomers[0].id && Math.random() < 0.4) {
                    paymentMode = 'CREDIT';
                    paymentType = 'CREDIT';
                    paymentStatus = 'PENDING';
                } else if (Math.random() < 0.15) {
                    paymentMode = 'CHEQUE';
                    paymentType = 'CASH';
                }
                
                // Pick 1-4 random products
                const numItems = randomInt(1, 4);
                const selectedProds = [];
                const pool = [...insertedProducts];
                for (let i = 0; i < numItems; i++) {
                    const idx = randomInt(0, pool.length - 1);
                    selectedProds.push(pool.splice(idx, 1)[0]);
                }
                
                let subTotalAmount = 0;
                let taxTotalAmount = 0;
                const saleItemsToInsert = [];
                
                for (const prod of selectedProds) {
                    // Check stock in tracking object
                    const batches = productStockTrack[prod.id] || [];
                    const availableBatches = batches.filter(b => b.quantity > 0);
                    if (availableBatches.length === 0) continue;
                    
                    const batch = availableBatches[0];
                    const maxQty = Math.min(batch.quantity, 10);
                    if (maxQty <= 0) continue;
                    
                    const qty = randomInt(1, maxQty);
                    
                    // Deduct stock in tracker
                    batch.quantity -= qty;
                    
                    // Deduct stock in DB
                    db.run(`
                        UPDATE inventory 
                        SET quantity = quantity - ? 
                        WHERE product_id = ? AND batch_no = ?
                    `, [qty, prod.id, batch.batch_no]);
                    
                    const rate = prod.sale_rate;
                    const discount = Math.random() < 0.2 ? randomChoice([5, 10]) : 0; // 20% chance of discount
                    const discountedRate = rate * (1 - discount / 100);
                    const amount = qty * discountedRate;
                    const taxRate = prod.gst_rate;
                    const taxAmount = amount * (taxRate / 100);
                    
                    subTotalAmount += amount;
                    taxTotalAmount += taxAmount;
                    
                    saleItemsToInsert.push({
                        product_id: prod.id,
                        batch_no: batch.batch_no,
                        quantity: qty,
                        rate: rate,
                        discount: discount,
                        tax_rate: taxRate,
                        amount: amount
                    });
                }
                
                if (saleItemsToInsert.length === 0) continue; // Skip if no items had stock
                
                const netAmount = subTotalAmount + taxTotalAmount;
                const cashReceivedStatus = paymentType === 'CASH' ? 'RECEIVED' : 'PENDING';
                const cashReceivedDate = paymentType === 'CASH' ? saleDate : null;
                
                let chequeNo = null, chequeDate = null, chequeBank = null;
                if (paymentMode === 'CHEQUE') {
                    chequeNo = String(randomInt(100000, 999999));
                    chequeDate = saleDate;
                    chequeBank = randomChoice(['HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank']);
                }
                
                // Insert Sale
                db.run(`
                    INSERT INTO sales (id, invoice_no, customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type, delivery_status, cash_received_status, cash_received_date, cheque_no, cheque_date, cheque_bank, remarks)
                    VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 'DELIVERED', ?, ?, ?, ?, ?, ?)
                `, [saleIdCounter, invoiceNo, customer.id, saleDate, subTotalAmount, taxTotalAmount, netAmount, paymentMode, paymentStatus, paymentType, cashReceivedStatus, cashReceivedDate, chequeNo, chequeDate, chequeBank, `Seeded sale ${invoiceNo}`]);
                
                // Insert items — note that margin_percent and sale_rate columns are omitted here to match the active DB structure
                for (const item of saleItemsToInsert) {
                    db.run(`
                        INSERT INTO sale_items (id, sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `, [saleItemIdCounter++, saleIdCounter, item.product_id, item.batch_no, item.quantity, item.rate, item.discount, item.tax_rate, item.amount]);
                }
                
                // If CREDIT, update customer balance & write ledger
                if (paymentType === 'CREDIT') {
                    customerBalances[customer.id] += netAmount;
                    
                    db.run(`
                        INSERT INTO ledger (customer_id, transaction_date, transaction_type, reference_no, debit, credit, balance, remarks)
                        VALUES (?, ?, 'SALE', ?, ?, 0, ?, ?)
                    `, [customer.id, saleDate, invoiceNo, netAmount, customerBalances[customer.id], `Credit sale invoice ${invoiceNo}`]);
                    
                    // Also maybe they make a partial payment on credit 10 days later
                    if (Math.random() < 0.6) {
                        const payDate = new Date(new Date(saleDate).getTime() + 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
                        if (payDate <= saleEndDate) {
                            const payAmount = Math.round(netAmount * randomChoice([0.5, 0.8, 1.0]));
                            customerBalances[customer.id] -= payAmount;
                            
                            db.run(`
                                INSERT INTO ledger (customer_id, transaction_date, transaction_type, reference_no, debit, credit, balance, remarks)
                                VALUES (?, ?, 'PAYMENT', ?, 0, ?, ?, ?)
                            `, [customer.id, payDate, `PAY-${invoiceNo}`, payAmount, customerBalances[customer.id], `Payment against invoice ${invoiceNo}`]);
                            
                            // Insert a payment entry for cash receipt
                            db.run(`
                                INSERT INTO payment_entries (sale_id, entry_type, amount, entry_date, remarks)
                                VALUES (?, 'CASH', ?, ?, ?)
                            `, [saleIdCounter, payAmount, payDate, `Payment received for credit sale ${invoiceNo}`]);
                            
                            if (payAmount === netAmount) {
                                db.run(`UPDATE sales SET payment_status = 'PAID' WHERE id = ?`, [saleIdCounter]);
                            } else {
                                db.run(`UPDATE sales SET payment_status = 'PARTIALLY_PAID' WHERE id = ?`, [saleIdCounter]);
                            }
                        }
                    }
                } else {
                    // Cash/Card/UPI/Cheque payments
                    db.run(`
                        INSERT INTO payment_entries (sale_id, entry_type, amount, entry_date, cheque_no, cheque_date, bank_name, remarks)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `, [saleIdCounter, paymentMode, netAmount, saleDate, chequeNo, chequeDate, chequeBank, `Payment received at billing for ${invoiceNo}`]);
                }
                
                saleIdCounter++;
            }
            
            // Update final customer balances in customer table
            for (const cId in customerBalances) {
                db.run(`UPDATE customers SET current_balance = ? WHERE id = ?`, [customerBalances[cId], cId]);
            }
            
            // Seed Expenses
            console.log(`Inserting ${EXPENSES.length} expenses...`);
            const insertExpenseStmt = db.prepare(`
                INSERT INTO expenses (category, description, amount, payment_mode, expense_date)
                VALUES (?, ?, ?, ?, ?)
            `);
            for (const exp of EXPENSES) {
                insertExpenseStmt.run([exp.category, exp.description, exp.amount, exp.payment_mode, exp.date]);
            }
            insertExpenseStmt.free();
            
            // Re-enable foreign keys
            db.run('PRAGMA foreign_keys = ON');
            
            // Save database
            const data = db.export();
            const bufferOut = Buffer.from(data);
            fs.writeFileSync(dbPath, bufferOut);
            console.log(`✓ Database successfully saved and seeded at: ${dbPath}`);
            db.close();
            
        } catch (err) {
            console.error(`Error processing database ${dbPath}:`, err);
            if (db) {
                try { db.close(); } catch(e) {}
            }
        }
    }
    
    console.log(`\n========================================`);
    console.log(`Seeding completed!`);
}

seed();
