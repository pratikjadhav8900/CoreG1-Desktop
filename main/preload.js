const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
    // Database operations
    db: {
        query: (sql, params) => ipcRenderer.invoke('db:query', sql, params),
        execute: (sql, params) => ipcRenderer.invoke('db:execute', sql, params),
        transaction: (queries) => ipcRenderer.invoke('db:transaction', queries),
    },

    // Products
    products: {
        getAll: (filters) => ipcRenderer.invoke('products:getAll', filters),
        getById: (id) => ipcRenderer.invoke('products:getById', id),
        create: (data) => ipcRenderer.invoke('products:create', data),
        update: (id, data) => ipcRenderer.invoke('products:update', id, data),
        delete: (id) => ipcRenderer.invoke('products:delete', id),
        search: (query) => ipcRenderer.invoke('products:search', query),
        getWithInventory: (filters) => ipcRenderer.invoke('products:getWithInventory', filters),
    },

    // Sales
    sales: {
        getAll: (filters) => ipcRenderer.invoke('sales:getAll', filters),
        getById: (id) => ipcRenderer.invoke('sales:getById', id),
        create: (data) => ipcRenderer.invoke('sales:create', data),
        update: (id, data) => ipcRenderer.invoke('sales:update', id, data),
        updateStatus: (id, status) => ipcRenderer.invoke('sales:updateStatus', id, status),
        delete: (id) => ipcRenderer.invoke('sales:delete', id),
        generateInvoice: (id) => ipcRenderer.invoke('sales:generateInvoice', id),
        downloadInvoicePDF: (id) => ipcRenderer.invoke('sales:downloadInvoicePDF', id),
        getPaymentEntries: (saleId) => ipcRenderer.invoke('sales:getPaymentEntries', saleId),
        createPaymentEntry: (data) => ipcRenderer.invoke('sales:createPaymentEntry', data),
        updateDeliveryStatus: (id, status) => ipcRenderer.invoke('sales:updateDeliveryStatus', id, status),
        updateCashReceivedStatus: (id, status, date) => ipcRenderer.invoke('sales:updateCashReceivedStatus', id, status, date),
        getCreditSales: (filters) => ipcRenderer.invoke('sales:getCreditSales', filters),
        getDailyCredit: () => ipcRenderer.invoke('sales:getDailyCredit'),
        getCustomerHistory: (customerId) => ipcRenderer.invoke('sales:getCustomerHistory', customerId),
    },

    // Purchases
    purchases: {
        getAll: (filters) => ipcRenderer.invoke('purchases:getAll', filters),
        getById: (id) => ipcRenderer.invoke('purchases:getById', id),
        create: (data) => ipcRenderer.invoke('purchases:create', data),
        update: (id, data) => ipcRenderer.invoke('purchases:update', id, data),
        updateStatus: (id, status) => ipcRenderer.invoke('purchases:updateStatus', { id, status }),
        delete: (id) => ipcRenderer.invoke('purchases:delete', id),
        downloadPDF: (id) => ipcRenderer.invoke('purchases:downloadPDF', id),
    },

    // Suppliers
    suppliers: {
        getAll: (filters) => ipcRenderer.invoke('suppliers:getAll', filters),
        getById: (id) => ipcRenderer.invoke('suppliers:getById', id),
        create: (data) => ipcRenderer.invoke('suppliers:create', data),
        update: (id, data) => ipcRenderer.invoke('suppliers:update', id, data),
        delete: (id) => ipcRenderer.invoke('suppliers:delete', id),
        createInline: (data) => ipcRenderer.invoke('suppliers:createInline', data),
    },

    // Customers
    customers: {
        getAll: (filters) => ipcRenderer.invoke('customers:getAll', filters),
        getById: (id) => ipcRenderer.invoke('customers:getById', id),
        create: (data) => ipcRenderer.invoke('customers:create', data),
        update: (id, data) => ipcRenderer.invoke('customers:update', id, data),
        delete: (id) => ipcRenderer.invoke('customers:delete', id),
        getLedger: (id) => ipcRenderer.invoke('customers:getLedger', id),
        createInline: (data) => ipcRenderer.invoke('customers:createInline', data),
        downloadLedgerPDF: (id) => ipcRenderer.invoke('customers:downloadLedgerPDF', id),
    },

    // Inventory
    inventory: {
        getAll: (filters) => ipcRenderer.invoke('inventory:getAll', filters),
        getByProduct: (productId) => ipcRenderer.invoke('inventory:getByProduct', productId),
        adjust: (data) => ipcRenderer.invoke('inventory:adjust', data),
        getLowStock: () => ipcRenderer.invoke('inventory:getLowStock'),
        getExpiring: (days) => ipcRenderer.invoke('inventory:getExpiring', days),
    },

    // Reports
    reports: {
        sales: (filters) => ipcRenderer.invoke('reports:sales', filters),
        purchases: (filters) => ipcRenderer.invoke('reports:purchases', filters),
        inventory: (filters) => ipcRenderer.invoke('reports:inventory', filters),
        gst: (filters) => ipcRenderer.invoke('reports:gst', filters),
        gstr1: (filters) => ipcRenderer.invoke('reports:gstr1', filters),
        gstr3b: (filters) => ipcRenderer.invoke('reports:gstr3b', filters),
        hsnSummary: (filters) => ipcRenderer.invoke('reports:hsnSummary', filters),
        detailedTax: (filters) => ipcRenderer.invoke('reports:detailedTax', filters),
        profitLoss: (filters) => ipcRenderer.invoke('reports:profitLoss', filters),
        exportPDF: (reportType, data) => ipcRenderer.invoke('reports:exportPDF', reportType, data),
        exportExcel: (reportType, data) => ipcRenderer.invoke('reports:exportExcel', reportType, data),
        brandSales: (filters) => ipcRenderer.invoke('reports:brandSales', filters),
        brandStock: () => ipcRenderer.invoke('reports:brandStock'),
    },

    // Dashboard
    dashboard: {
        getStats: () => ipcRenderer.invoke('dashboard:getStats'),
        getSalesChart: (period) => ipcRenderer.invoke('dashboard:getSalesChart', period),
        getTopProducts: (limit) => ipcRenderer.invoke('dashboard:getTopProducts', limit),
        getBrandSales: () => ipcRenderer.invoke('dashboard:getBrandSales'),
    },

    // Settings
    settings: {
        get: (key) => ipcRenderer.invoke('settings:get', key),
        set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
        getAll: () => ipcRenderer.invoke('settings:getAll'),
    },

    // File operations
    file: {
        selectFile: (options) => ipcRenderer.invoke('file:select', options),
        saveFile: (options) => ipcRenderer.invoke('file:save', options),
    },

    // App info
    app: {
        getVersion: () => ipcRenderer.invoke('app:getVersion'),
        isPackaged: () => ipcRenderer.invoke('app:isPackaged'),
        quit: () => ipcRenderer.invoke('app:quit'),
    },

    // Products extensions
    productScanner: {
        searchByBarcode: (barcode) => ipcRenderer.invoke('products:searchByBarcode', barcode),
    },
    // License operations
    license: {
        check: () => ipcRenderer.invoke('license:check'),
        activate: (key) => ipcRenderer.invoke('license:activate', key),
        getHardwareID: () => ipcRenderer.invoke('license:getHardwareID'),
        getRawHardwareID: () => ipcRenderer.invoke('license:getRawHardwareID'),
        deactivate: () => ipcRenderer.invoke('license:deactivate'),
    },

    // Backup operations
    backup: {
        create: () => ipcRenderer.invoke('backup:create'),
        list: () => ipcRenderer.invoke('backup:list'),
        restore: (path) => ipcRenderer.invoke('backup:restore', path),
        stats: () => ipcRenderer.invoke('backup:stats'),
    },

    // Alert operations
    alerts: {
        check: () => ipcRenderer.invoke('alerts:check'),
        summary: () => ipcRenderer.invoke('alerts:summary'),
        lowStock: () => ipcRenderer.invoke('alerts:lowStock'),
        expiring: () => ipcRenderer.invoke('alerts:expiring'),
    },

    // Print operations
    print: {
        invoice: (saleId) => ipcRenderer.invoke('print:invoice', saleId),
    },

    // Expenses
    expenses: {
        getAll: (filters) => ipcRenderer.invoke('expenses:getAll', filters),
        getById: (id) => ipcRenderer.invoke('expenses:getById', id),
        create: (data) => ipcRenderer.invoke('expenses:create', data),
        update: (id, data) => ipcRenderer.invoke('expenses:update', id, data),
        delete: (id) => ipcRenderer.invoke('expenses:delete', id),
        getCategories: () => ipcRenderer.invoke('expenses:getCategories'),
    },

    // User Management
    users: {
        getProfile: () => ipcRenderer.invoke('users:getProfile'),
        updateProfile: (data) => ipcRenderer.invoke('users:updateProfile', data),
        changePassword: (current, newPass) => ipcRenderer.invoke('users:changePassword', current, newPass),
        uploadAvatar: (path) => ipcRenderer.invoke('users:uploadAvatar', path),
        isSetupRequired: () => ipcRenderer.invoke('users:isSetupRequired'),
    },

    // Software Updates
    updates: {
        check: () => ipcRenderer.invoke('update:check'),
        download: (downloadUrl) => ipcRenderer.invoke('update:download', downloadUrl),
        cancel: () => ipcRenderer.invoke('update:cancel'),
        install: (path) => ipcRenderer.invoke('update:install', path),
        getStatus: () => ipcRenderer.invoke('update:getStatus'),
        onDownloadProgress: (callback) => {
            const subscription = (event, percent) => callback(percent);
            ipcRenderer.on('update:download-progress', subscription);
            return () => {
                ipcRenderer.removeListener('update:download-progress', subscription);
            };
        }
    }
});
