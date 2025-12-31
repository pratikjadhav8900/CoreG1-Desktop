const { Notification } = require('electron');
const path = require('path');

class AlertManager {
    constructor(database) {
        this.database = database;
        this.checkInterval = null;
        this.isRunning = false;
        this.lastCheck = null;
    }

    /**
     * Initialize alert manager
     */
    async init() {
        console.log('✓ Alert manager initialized');
        // Run initial check
        await this.checkAlerts();
    }

    /**
     * Start periodic alert checks
     */
    startPeriodicChecks(intervalMinutes = 60) {
        if (this.isRunning) {
            this.stopPeriodicChecks();
        }

        const intervalMs = intervalMinutes * 60 * 1000;

        this.checkInterval = setInterval(() => {
            this.checkAlerts();
        }, intervalMs);

        this.isRunning = true;
        console.log(`✓ Alert checks scheduled (every ${intervalMinutes} minutes)`);
    }

    /**
     * Stop periodic checks
     */
    stopPeriodicChecks() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            this.isRunning = false;
            console.log('✓ Alert checks stopped');
        }
    }

    /**
     * Check for low stock and expiring items
     */
    async checkAlerts() {
        try {
            this.lastCheck = new Date();

            const lowStockItems = await this.checkLowStock();
            const expiringItems = await this.checkExpiringItems();

            // Send notifications
            if (lowStockItems.length > 0) {
                this.sendLowStockNotification(lowStockItems);
            }

            if (expiringItems.length > 0) {
                this.sendExpiryNotification(expiringItems);
            }

            return {
                lowStock: lowStockItems,
                expiring: expiringItems,
                checkedAt: this.lastCheck
            };
        } catch (error) {
            console.error('Alert check failed:', error);
            return null;
        }
    }

    /**
     * Check for low stock items
     */
    async checkLowStock() {
        try {
            const query = `
        SELECT 
          p.id,
          p.name,
          p.code,
          p.reorder_level,
          COALESCE(SUM(i.quantity), 0) as current_stock
        FROM products p
        LEFT JOIN inventory i ON p.id = i.product_id
        WHERE p.is_active = 1
        GROUP BY p.id
        HAVING current_stock <= p.reorder_level
        ORDER BY current_stock ASC
        LIMIT 10
      `;

            const result = this.database.query(query);
            return result || [];
        } catch (error) {
            console.error('Low stock check failed:', error);
            return [];
        }
    }

    /**
     * Check for expiring items
     */
    async checkExpiringItems() {
        try {
            const query = `
        SELECT 
          p.name,
          p.code,
          i.batch_no,
          i.expiry_date,
          i.quantity,
          CAST((julianday(i.expiry_date) - julianday('now')) AS INTEGER) as days_to_expiry
        FROM inventory i
        JOIN products p ON i.product_id = p.id
        WHERE i.expiry_date IS NOT NULL
          AND i.quantity > 0
          AND julianday(i.expiry_date) - julianday('now') <= 30
          AND julianday(i.expiry_date) - julianday('now') >= 0
        ORDER BY days_to_expiry ASC
        LIMIT 10
      `;

            const result = this.database.query(query);
            return result || [];
        } catch (error) {
            console.error('Expiry check failed:', error);
            return [];
        }
    }

    /**
     * Send low stock notification
     */
    sendLowStockNotification(items) {
        if (!Notification.isSupported()) return;

        const count = items.length;
        const title = `⚠️ Low Stock Alert`;
        const body = count === 1
            ? `${items[0].name} is running low (${items[0].current_stock} units)`
            : `${count} products are running low on stock`;

        const notification = new Notification({
            title,
            body,
            icon: path.join(__dirname, '../assets/icons/icon.png'),
            urgency: 'normal'
        });

        notification.show();
    }

    /**
     * Send expiry notification
     */
    sendExpiryNotification(items) {
        if (!Notification.isSupported()) return;

        const count = items.length;
        const criticalItems = items.filter(i => i.days_to_expiry <= 7);

        const title = criticalItems.length > 0
            ? `🔴 Critical Expiry Alert`
            : `⚠️ Expiry Alert`;

        const body = count === 1
            ? `${items[0].name} (${items[0].batch_no}) expires in ${items[0].days_to_expiry} days`
            : `${count} items expiring soon (${criticalItems.length} critical)`;

        const notification = new Notification({
            title,
            body,
            icon: path.join(__dirname, '../assets/icons/icon.png'),
            urgency: criticalItems.length > 0 ? 'critical' : 'normal'
        });

        notification.show();
    }

    /**
     * Get alert summary
     */
    async getAlertSummary() {
        const lowStock = await this.checkLowStock();
        const expiring = await this.checkExpiringItems();

        return {
            lowStockCount: lowStock.length,
            expiringCount: expiring.length,
            criticalExpiryCount: expiring.filter(i => i.days_to_expiry <= 7).length,
            lastCheck: this.lastCheck
        };
    }
}

module.exports = AlertManager;
