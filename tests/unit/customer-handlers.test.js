const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

describe('Customer Management Tests', () => {
    beforeAll(async () => {
        await initTestDatabase();
    });

    afterAll(() => {
        cleanupTestDatabase();
    });

    beforeEach(() => {
        clearAllData();
    });

    describe('Create Customer', () => {
        test('should create a new customer successfully', () => {
            const customerId = execute(`
        INSERT INTO customers (name, phone, email, address, city, gst_no, credit_limit, opening_balance)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, ['John Doe', '9876543210', 'john@test.com', '123 St', 'Mumbai', 'GST123', 50000, 0]);

            expect(customerId).toBeTruthy();

            const customer = queryOne('SELECT * FROM customers WHERE id = ?', [customerId]);
            expect(customer.name).toBe('John Doe');
            expect(customer.is_active).toBe(1);
        });
    });

    describe('Update Customer', () => {
        test('should update customer details', () => {
            const customerId = execute(`
        INSERT INTO customers (name, phone)
        VALUES (?, ?)
      `, ['Jane Doe', '1231231234']);

            execute(`
        UPDATE customers 
        SET name = ?, city = ?
        WHERE id = ?
      `, ['Jane Updated', 'Delhi', customerId]);

            const customer = queryOne('SELECT * FROM customers WHERE id = ?', [customerId]);
            expect(customer.name).toBe('Jane Updated');
            expect(customer.city).toBe('Delhi');
        });
    });

    describe('Delete Customer', () => {
        test('should soft delete customer by setting is_active to 0', () => {
            const customerId = execute(`
        INSERT INTO customers (name)
        VALUES (?)
      `, ['To Delete']);

            // Simulate the handler logic: soft delete
            execute('UPDATE customers SET is_active = 0 WHERE id = ?', [customerId]);

            // Verify DB state
            const customer = queryOne('SELECT * FROM customers WHERE id = ?', [customerId]);
            expect(customer.is_active).toBe(0);
        });

        test('getAll filter should exclude deleted customers', () => {
            // Add active customer
            execute(`INSERT INTO customers (name, is_active) VALUES (?, ?)`, ['Active Customer', 1]);

            // Add deleted customer
            execute(`INSERT INTO customers (name, is_active) VALUES (?, ?)`, ['Deleted Customer', 0]);

            // Simulate getAll query
            const results = query('SELECT * FROM customers WHERE is_active = 1');

            expect(results.length).toBe(1);
            expect(results[0].name).toBe('Active Customer');
        });
    });

    describe('Customer Search', () => {
        test('should search customers by name', () => {
            execute(`INSERT INTO customers (name, phone) VALUES (?, ?)`, ['Alpha Customer', '111']);
            execute(`INSERT INTO customers (name, phone) VALUES (?, ?)`, ['Beta Customer', '222']);

            const results = query(`
        SELECT * FROM customers 
        WHERE is_active = 1 AND (name LIKE ? OR phone LIKE ?)
      `, ['%Alpha%', '%Alpha%']);

            expect(results.length).toBe(1);
            expect(results[0].name).toBe('Alpha Customer');
        });

        test('should search customers by phone', () => {
            execute(`INSERT INTO customers (name, phone) VALUES (?, ?)`, ['Gamma Customer', '9998887777']);

            const results = query(`
          SELECT * FROM customers 
          WHERE is_active = 1 AND (name LIKE ? OR phone LIKE ?)
        `, ['%999%', '%999%']);

            expect(results.length).toBe(1);
            expect(results[0].name).toBe('Gamma Customer');
        });
    });
});



