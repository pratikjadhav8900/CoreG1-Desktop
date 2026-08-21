const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

describe('Invoice & Multi-Item Sales Verification', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(() => {
        clearAllData();

        // Create Customer
        execute(`
            INSERT INTO customers (id, code, name, phone, gst_no, is_active)
            VALUES (1, 'CUST0001', 'Sumit Food Bazar', '9876543210', '27ABCDE1234F1Z5', 1)
        `);

        // Create Products
        execute(`
            INSERT INTO products (id, code, name, unit, alternative_unit, conversion_factor, mrp, purchase_rate, sale_rate, gst_rate)
            VALUES (1, 'P001', 'Baby Paan', 'PCS', 'BOX', 12, 150, 100, 150, 5)
        `);
        execute(`
            INSERT INTO products (id, code, name, unit, alternative_unit, conversion_factor, mrp, purchase_rate, sale_rate, gst_rate)
            VALUES (2, 'P002', 'Whole Orange', 'PCS', NULL, 1, 150, 100, 150, 5)
        `);
        execute(`
            INSERT INTO products (id, code, name, unit, alternative_unit, conversion_factor, mrp, purchase_rate, sale_rate, gst_rate)
            VALUES (3, 'P003', 'Whole Pineapple', 'PCS', NULL, 1, 150, 100, 150, 5)
        `);

        // Setup Inventory
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (1, '31', 100)`);
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (2, '31', 100)`);
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (3, '31', 100)`);
        execute(`INSERT INTO inventory (product_id, batch_no, quantity) VALUES (1, '32', 50)`);
    });

    // Helper to simulate sales:create IPC handler
    function createSale(saleData) {
        const saleResult = execute(`
            INSERT INTO sales (customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status, payment_type, delivery_status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            saleData.customer_id,
            saleData.sale_date,
            saleData.total_amount,
            saleData.discount || 0,
            saleData.tax_amount || 0,
            saleData.net_amount,
            saleData.payment_mode || 'CASH',
            saleData.payment_status || 'PAID',
            saleData.payment_type || 'CASH',
            saleData.delivery_status || 'DELIVERED'
        ]);

        const saleId = saleResult;

        saleData.items.forEach(item => {
            const conversionFactor = item.selected_unit === item.alternative_unit ? (item.conversion_factor || 1) : 1;
            const baseQuantity = item.quantity * conversionFactor;

            execute(`
                INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount, unit, conversion_factor)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                saleId,
                item.product_id,
                item.batch_no,
                item.quantity,
                item.rate,
                item.discount || 0,
                item.tax_rate || 0,
                item.amount,
                item.selected_unit || item.base_unit || 'PCS',
                conversionFactor
            ]);

            execute(`
                UPDATE inventory 
                SET quantity = MAX(0, quantity - ?) 
                WHERE product_id = ? AND batch_no = ?
            `, [baseQuantity, item.product_id, item.batch_no]);
        });

        return saleId;
    }

    test('Test A — Create one invoice with 1 product produces exactly 1 invoice row', () => {
        const saleId = createSale({
            customer_id: 1,
            sale_date: '2026-08-21',
            total_amount: 300,
            discount: 0,
            tax_amount: 15,
            net_amount: 315,
            items: [
                { product_id: 1, batch_no: '31', quantity: 2, rate: 150, discount: 0, tax_rate: 5, amount: 315, base_unit: 'PCS' }
            ]
        });

        const salesList = query(`
            SELECT s.*, c.name as customer_name
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
        `);

        expect(salesList).toHaveLength(1);
        expect(salesList[0].id).toBe(saleId);
        expect(salesList[0].customer_name).toBe('Sumit Food Bazar');

        const items = query('SELECT * FROM sale_items WHERE sale_id = ?', [saleId]);
        expect(items).toHaveLength(1);
    });

    test('Test B — Create ONE invoice with 3 different products produces 1 invoice and 3 line items', () => {
        const saleId = createSale({
            customer_id: 1,
            sale_date: '2026-08-21',
            total_amount: 600, // 300 + 150 + 150
            discount: 0,
            tax_amount: 30,    // 5% of 600 = 30
            net_amount: 630,
            items: [
                { product_id: 1, batch_no: '31', quantity: 2, rate: 150, discount: 0, tax_rate: 5, amount: 315, base_unit: 'PCS' },
                { product_id: 2, batch_no: '31', quantity: 1, rate: 150, discount: 0, tax_rate: 5, amount: 157.5, base_unit: 'PCS' },
                { product_id: 3, batch_no: '31', quantity: 1, rate: 150, discount: 0, tax_rate: 5, amount: 157.5, base_unit: 'PCS' }
            ]
        });

        // 1 invoice listing
        const salesList = query(`
            SELECT s.*, c.name as customer_name
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
        `);
        expect(salesList).toHaveLength(1);
        expect(salesList[0].id).toBe(saleId);
        expect(salesList[0].total_amount).toBe(600);
        expect(salesList[0].tax_amount).toBe(30);
        expect(salesList[0].net_amount).toBe(630);

        // 3 line items
        const items = query(`
            SELECT si.*, p.name as product_name 
            FROM sale_items si 
            JOIN products p ON si.product_id = p.id 
            WHERE si.sale_id = ?
        `, [saleId]);
        expect(items).toHaveLength(3);
        expect(items.map(i => i.product_name)).toEqual(['Baby Paan', 'Whole Orange', 'Whole Pineapple']);
    });

    test('Test C — Multiple products using the SAME batch: 1 invoice, no duplication', () => {
        const saleId = createSale({
            customer_id: 1,
            sale_date: '2026-08-21',
            total_amount: 600,
            discount: 0,
            tax_amount: 30,
            net_amount: 630,
            items: [
                { product_id: 1, batch_no: '31', quantity: 2, rate: 150, discount: 0, tax_rate: 5, amount: 315, base_unit: 'PCS' },
                { product_id: 2, batch_no: '31', quantity: 1, rate: 150, discount: 0, tax_rate: 5, amount: 157.5, base_unit: 'PCS' },
                { product_id: 3, batch_no: '31', quantity: 1, rate: 150, discount: 0, tax_rate: 5, amount: 157.5, base_unit: 'PCS' }
            ]
        });

        // Query sales:getById
        const sale = queryOne(`
            SELECT s.*, c.name as customer_name
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            WHERE s.id = ?
        `, [saleId]);
        expect(sale).not.toBeNull();
        expect(sale.id).toBe(saleId);

        const items = query(`
            SELECT si.*, p.name as product_name, p.unit as base_unit
            FROM sale_items si
            LEFT JOIN products p ON si.product_id = p.id
            WHERE si.sale_id = ?
        `, [saleId]);
        expect(items).toHaveLength(3);
        items.forEach(i => expect(i.batch_no).toBe('31'));
    });

    test('Test D — Multiple products using DIFFERENT batches: 1 invoice, correct batches', () => {
        const saleId = createSale({
            customer_id: 1,
            sale_date: '2026-08-21',
            total_amount: 450,
            discount: 0,
            tax_amount: 22.5,
            net_amount: 472.5,
            items: [
                { product_id: 1, batch_no: '31', quantity: 1, rate: 150, discount: 0, tax_rate: 5, amount: 157.5, base_unit: 'PCS' },
                { product_id: 1, batch_no: '32', quantity: 1, rate: 150, discount: 0, tax_rate: 5, amount: 157.5, base_unit: 'PCS' },
                { product_id: 2, batch_no: '31', quantity: 1, rate: 150, discount: 0, tax_rate: 5, amount: 157.5, base_unit: 'PCS' }
            ]
        });

        const items = query('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id', [saleId]);
        expect(items).toHaveLength(3);
        expect(items[0].batch_no).toBe('31');
        expect(items[1].batch_no).toBe('32');
        expect(items[2].batch_no).toBe('31');
    });

    test('Test E — Same customer creates multiple invoices: Customer list still shows ONE customer', () => {
        // Create 3 invoices for the same customer
        createSale({
            customer_id: 1,
            sale_date: '2026-08-21',
            total_amount: 150,
            discount: 0,
            tax_amount: 7.5,
            net_amount: 157.5,
            items: [{ product_id: 1, batch_no: '31', quantity: 1, rate: 150, amount: 157.5 }]
        });
        createSale({
            customer_id: 1,
            sale_date: '2026-08-21',
            total_amount: 300,
            discount: 0,
            tax_amount: 15,
            net_amount: 315,
            items: [{ product_id: 2, batch_no: '31', quantity: 2, rate: 150, amount: 315 }]
        });
        createSale({
            customer_id: 1,
            sale_date: '2026-08-21',
            total_amount: 450,
            discount: 0,
            tax_amount: 22.5,
            net_amount: 472.5,
            items: [{ product_id: 3, batch_no: '31', quantity: 3, rate: 150, amount: 472.5 }]
        });

        // Customers list query (customers:getAll)
        const customers = query('SELECT * FROM customers WHERE is_active = 1');
        expect(customers).toHaveLength(1);
        expect(customers[0].name).toBe('Sumit Food Bazar');
    });
});
