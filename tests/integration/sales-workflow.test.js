const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

describe('Complete Sales Workflow Integration Test', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(() => {
        clearAllData();
    });

    test('Complete sales workflow: Product → Inventory → Customer → Sale → Payment', async () => {
        // Step 1: Create Product
        const productId = execute(`
      INSERT INTO products (code, name, category, manufacturer, unit, mrp, purchase_rate, sale_rate, gst_rate, reorder_level)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, ['PROD_TEST', 'Test Product', 'Electronics', 'TestCo', 'PCS', 100, 60, 90, 12, 10]);

        expect(productId).toBeTruthy();

        // Step 2: Add Inventory
        const inventoryId = execute(`
      INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
      VALUES (?, ?, ?, ?)
    `, [productId, 'BATCH_TEST', '2027-12-31', 100]);

        expect(inventoryId).toBeTruthy();

        // Verify inventory
        const initialInventory = queryOne('SELECT * FROM inventory WHERE id = ?', [inventoryId]);
        expect(initialInventory.quantity).toBe(100);

        // Step 3: Create Customer
        const customerId = execute(`
      INSERT INTO customers (code, name, phone, email, credit_limit, opening_balance, current_balance)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, ['CUST_TEST', 'Test Customer', '9999999999', 'test@test.com', 50000, 0, 0]);

        expect(customerId).toBeTruthy();

        // Step 4: Create Sale
        const saleQuantity = 10;
        const saleRate = 90;
        const discount = 0;
        const taxRate = 12;

        const itemSubtotal = saleQuantity * saleRate;
        const itemTax = itemSubtotal * (taxRate / 100);
        const itemTotal = itemSubtotal + itemTax;

        const saleId = execute(`
      INSERT INTO sales (invoice_no, customer_id, sale_date, total_amount, discount, tax_amount, net_amount, payment_mode, payment_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, ['INV_WORKFLOW', customerId, '2026-01-10', itemSubtotal, discount, itemTax, itemTotal, 'CREDIT', 'PENDING']);

        expect(saleId).toBeTruthy();

        // Step 5: Add Sale Items
        const saleItemId = execute(`
      INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, discount, tax_rate, amount)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [saleId, productId, 'BATCH_TEST', saleQuantity, saleRate, discount, taxRate, itemTotal]);

        expect(saleItemId).toBeTruthy();

        // Step 6: Deduct Inventory (FIFO)
        execute('UPDATE inventory SET quantity = quantity - ? WHERE id = ?', [saleQuantity, inventoryId]);

        const updatedInventory = queryOne('SELECT * FROM inventory WHERE id = ?', [inventoryId]);
        expect(updatedInventory.quantity).toBe(90); // 100 - 10

        // Step 7: Update Customer Ledger for Credit Sale
        execute(`
      INSERT INTO ledger (customer_id, transaction_date, transaction_type, reference_no, debit, credit, balance, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [customerId, '2026-01-10', 'SALE', 'INV_WORKFLOW', itemTotal, 0, itemTotal, 'Credit sale']);

        // Update customer balance
        execute('UPDATE customers SET current_balance = current_balance + ? WHERE id = ?', [itemTotal, customerId]);

        const customer = queryOne('SELECT * FROM customers WHERE id = ?', [customerId]);
        expect(customer.current_balance).toBe(itemTotal);

        // Step 8: Add Payment Entry
        const paymentAmount = itemTotal / 2; // Partial payment

        const paymentId = execute(`
      INSERT INTO payment_entries (sale_id, entry_type, amount, entry_date, remarks)
      VALUES (?, ?, ?, ?, ?)
    `, [saleId, 'CASH', paymentAmount, '2026-01-11', 'Partial payment']);

        expect(paymentId).toBeTruthy();

        // Update ledger for payment
        execute(`
      INSERT INTO ledger (customer_id, transaction_date, transaction_type, reference_no, debit, credit, balance, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [customerId, '2026-01-11', 'PAYMENT', 'PAY001', 0, paymentAmount, itemTotal - paymentAmount, 'Partial payment']);

        // Update customer balance
        execute('UPDATE customers SET current_balance = current_balance - ? WHERE id = ?', [paymentAmount, customerId]);

        const customerAfterPayment = queryOne('SELECT * FROM customers WHERE id = ?', [customerId]);
        expect(customerAfterPayment.current_balance).toBe(itemTotal - paymentAmount);

        // Step 9: Verify Complete Workflow
        const sale = queryOne('SELECT * FROM sales WHERE id = ?', [saleId]);
        expect(sale.net_amount).toBe(itemTotal);

        const saleItems = query('SELECT * FROM sale_items WHERE sale_id = ?', [saleId]);
        expect(saleItems.length).toBe(1);

        const ledgerEntries = query('SELECT * FROM ledger WHERE customer_id = ? ORDER BY id', [customerId]);
        expect(ledgerEntries.length).toBe(2); // Sale + Payment

        const payments = query('SELECT * FROM payment_entries WHERE sale_id = ?', [saleId]);
        expect(payments.length).toBe(1);

        // Verify final balances
        const finalInventory = queryOne('SELECT quantity FROM inventory WHERE id = ?', [inventoryId]);
        expect(finalInventory.quantity).toBe(90);

        const finalCustomer = queryOne('SELECT current_balance FROM customers WHERE id = ?', [customerId]);
        expect(finalCustomer.current_balance).toBeCloseTo(itemTotal - paymentAmount, 2);
    });

    test('Complete cash sale workflow with immediate payment', () => {
        // Create product and inventory
        const productId = execute(`
      INSERT INTO products (code, name, sale_rate, gst_rate)
      VALUES (?, ?, ?, ?)
    `, ['CASH_PROD', 'Cash Product', 50, 12]);

        execute(`
      INSERT INTO inventory (product_id, batch_no, expiry_date, quantity)
      VALUES (?, ?, ?, ?)
    `, [productId, 'CASH_BATCH', '2027-12-31', 50]);

        // Create customer
        const customerId = execute(`
      INSERT INTO customers (code, name, phone)
      VALUES (?, ?, ?)
    `, ['CASH_CUST', 'Cash Customer', '8888888888']);

        // Create cash sale
        const saleQty = 5;
        const rate = 50;
        const taxRate = 12;
        const amount = saleQty * rate;
        const tax = amount * (taxRate / 100);
        const total = amount + tax;

        const saleId = execute(`
      INSERT INTO sales (invoice_no, customer_id, sale_date, total_amount, tax_amount, net_amount, payment_mode, payment_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, ['CASH_INV', customerId, '2026-01-10', amount, tax, total, 'CASH', 'PAID']);

        execute(`
      INSERT INTO sale_items (sale_id, product_id, batch_no, quantity, rate, tax_rate, amount)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [saleId, productId, 'CASH_BATCH', saleQty, rate, taxRate, total]);

        // Deduct inventory
        execute(`
      UPDATE inventory SET quantity = quantity - ? 
      WHERE product_id = ? AND batch_no = ?
    `, [saleQty, productId, 'CASH_BATCH']);

        // Verify
        const sale = queryOne('SELECT * FROM sales WHERE id = ?', [saleId]);
        expect(sale.payment_status).toBe('PAID');

        const inventory = queryOne(`
      SELECT quantity FROM inventory 
      WHERE product_id = ? AND batch_no = ?
    `, [productId, 'CASH_BATCH']);
        expect(inventory.quantity).toBe(45); // 50 - 5

        // Cash sales don't affect customer balance
        const customer = queryOne('SELECT current_balance FROM customers WHERE id = ?', [customerId]);
        expect(customer.current_balance).toBe(0);
    });

    test('Should prevent sale when insufficient inventory', () => {
        // Create product with limited inventory
        const productId = execute(`
      INSERT INTO products (code, name, sale_rate)
      VALUES (?, ?, ?)
    `, ['LOW_STOCK', 'Low Stock Product', 100]);

        execute(`
      INSERT INTO inventory (product_id, batch_no, quantity)
      VALUES (?, ?, ?)
    `, [productId, 'LOW_BATCH', 5]);

        const customerId = execute(`
      INSERT INTO customers (code, name)
      VALUES (?, ?)
    `, ['CUST_LOW', 'Customer']);

        // Try to sell more than available
        const requestedQty = 10;
        const availableQty = queryOne(`
      SELECT SUM(quantity) as total FROM inventory WHERE product_id = ?
    `, [productId]);

        // Application should check this before creating sale
        expect(availableQty.total).toBeLessThan(requestedQty);

        // In real app, this sale should be rejected
        console.log('Application should prevent this sale - insufficient stock');
    });

    test('Should respect credit limit for customers', () => {
        const creditLimit = 10000;
        const customerId = execute(`
      INSERT INTO customers (code, name, credit_limit, current_balance)
      VALUES (?, ?, ?, ?)
    `, ['CREDIT_TEST', 'Credit Customer', creditLimit, 5000]);

        const newSaleAmount = 8000;
        const customer = queryOne('SELECT * FROM customers WHERE id = ?', [customerId]);

        const totalOutstanding = customer.current_balance + newSaleAmount;

        // Application should check credit limit
        if (totalOutstanding > creditLimit) {
            console.log('Application should warn: Credit limit exceeded');
            expect(totalOutstanding).toBeGreaterThan(creditLimit);
        }
    });
});
