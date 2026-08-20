/**
 * Test data fixtures for generic retail ERP testing
 */

const testProducts = [
    {
        code: 'PROD001',
        name: 'Wireless Mouse',
        category: 'Electronics',
        manufacturer: 'Logitech',
        unit: 'PCS',
        mrp: 50,
        purchase_rate: 30,
        sale_rate: 45,
        gst_rate: 12,
        reorder_level: 10
    },
    {
        code: 'PROD002',
        name: 'Office Chair',
        category: 'Furniture',
        manufacturer: 'Steelcase',
        unit: 'PCS',
        mrp: 120,
        purchase_rate: 80,
        sale_rate: 110,
        gst_rate: 12,
        reorder_level: 5
    },
    {
        code: 'PROD003',
        name: 'Coffee Mug',
        category: 'Kitchenware',
        manufacturer: 'CeramicsCo',
        unit: 'PCS',
        mrp: 150,
        purchase_rate: 100,
        sale_rate: 140,
        gst_rate: 18,
        reorder_level: 15
    },
    {
        code: 'PROD004',
        name: 'Leather Wallet',
        category: 'Accessories',
        manufacturer: 'Fossil',
        unit: 'PCS',
        mrp: 200,
        purchase_rate: 150,
        sale_rate: 180,
        gst_rate: 12,
        reorder_level: 8
    }
];

const testInventory = [
    {
        product_code: 'PROD001',
        batch_no: 'BATCH001',
        expiry_date: '2026-12-31',
        quantity: 100
    },
    {
        product_code: 'PROD002',
        batch_no: 'BATCH002',
        expiry_date: '2026-06-30',
        quantity: 50
    },
    {
        product_code: 'PROD003',
        batch_no: 'BATCH003',
        expiry_date: '2027-03-15',
        quantity: 75
    },
    {
        product_code: 'PROD004',
        batch_no: 'BATCH004',
        expiry_date: '2025-02-28', // Expiring soon
        quantity: 20
    }
];

const testCustomers = [
    {
        code: 'CUST001',
        name: 'John Doe',
        phone: '9876543210',
        email: 'john@example.com',
        address: '123 Main St',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400001',
        credit_limit: 50000,
        opening_balance: 0,
        current_balance: 0
    },
    {
        code: 'CUST002',
        name: 'Jane Smith',
        phone: '9876543211',
        email: 'jane@example.com',
        address: '456 Park Ave',
        city: 'Delhi',
        state: 'Delhi',
        pincode: '110001',
        credit_limit: 30000,
        opening_balance: 5000,
        current_balance: 5000
    },
    {
        code: 'CUST003',
        name: 'ABC General Store',
        phone: '9876543212',
        email: 'abc@generalstore.com',
        address: '789 Store Rd',
        city: 'Bangalore',
        state: 'Karnataka',
        pincode: '560001',
        gst_no: '29ABCDE1234F1Z5',
        credit_limit: 100000,
        opening_balance: 0,
        current_balance: 0
    }
];

const testSuppliers = [
    {
        code: 'SUPP001',
        name: 'Global Supply Co',
        phone: '9876543220',
        email: 'info@globalsupply.com',
        address: '789 Supply St',
        city: 'Bangalore',
        state: 'Karnataka',
        pincode: '560001',
        gst_no: '29ABCDE1234F1Z5'
    },
    {
        code: 'SUPP002',
        name: 'Apex Distributors',
        phone: '9876543221',
        email: 'contact@apexdist.com',
        address: '321 Dist Rd',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600001',
        gst_no: '33XYZAB5678G2W6'
    }
];

const testSales = [
    {
        invoice_no: 'INV001',
        customer_code: 'CUST001',
        sale_date: '2026-01-10',
        payment_mode: 'CASH',
        payment_status: 'PAID',
        items: [
            {
                product_code: 'PROD001',
                batch_no: 'BATCH001',
                quantity: 5,
                rate: 45,
                discount: 0,
                tax_rate: 12
            },
            {
                product_code: 'PROD003',
                batch_no: 'BATCH003',
                quantity: 2,
                rate: 140,
                discount: 10,
                tax_rate: 18
            }
        ]
    },
    {
        invoice_no: 'INV002',
        customer_code: 'CUST002',
        sale_date: '2026-01-10',
        payment_mode: 'CREDIT',
        payment_status: 'PENDING',
        items: [
            {
                product_code: 'PROD002',
                batch_no: 'BATCH002',
                quantity: 10,
                rate: 110,
                discount: 50,
                tax_rate: 12
            }
        ]
    }
];

const testPurchases = [
    {
        invoice_no: 'PINV001',
        supplier_code: 'SUPP001',
        purchase_date: '2026-01-05',
        payment_status: 'PAID',
        items: [
            {
                product_code: 'PROD001',
                batch_no: 'BATCH005',
                expiry_date: '2027-06-30',
                quantity: 200,
                free_quantity: 10,
                rate: 30,
                discount: 0,
                tax_rate: 12
            }
        ]
    }
];

module.exports = {
    testProducts,
    testInventory,
    testCustomers,
    testSuppliers,
    testSales,
    testPurchases
};
