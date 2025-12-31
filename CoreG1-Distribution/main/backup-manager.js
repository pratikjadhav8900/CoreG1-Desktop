const fs = require('fs');
const path = require('path');
const { app } = require('electron');

class BackupManager {
    constructor(database) {
        this.database = database;
        this.backupDir = path.join(app.getPath('documents'), 'CoreG1-Backups');
        this.isScheduled = false;
        this.backupInterval = null;
    }

    /**
     * Initialize backup directory
     */
    async init() {
        try {
            if (!fs.existsSync(this.backupDir)) {
                fs.mkdirSync(this.backupDir, { recursive: true });
            }
            console.log('✓ Backup directory initialized:', this.backupDir);
        } catch (error) {
            console.error('Failed to initialize backup directory:', error);
        }
    }

    /**
     * Create a manual backup
     */
    async createBackup() {
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
            const backupFileName = `coreg1_backup_${timestamp}.db`;
            const backupPath = path.join(this.backupDir, backupFileName);

            // Get database binary data
            const data = this.database.db.export();
            const buffer = Buffer.from(data);

            // Write to file
            fs.writeFileSync(backupPath, buffer);

            console.log('✓ Backup created:', backupPath);

            // Clean old backups
            await this.cleanOldBackups();

            return {
                success: true,
                path: backupPath,
                size: buffer.length,
                timestamp: new Date().toISOString()
            };
        } catch (error) {
            console.error('Backup failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Schedule automatic backups
     */
    scheduleBackups(frequency = 'daily') {
        if (this.isScheduled) {
            this.stopScheduledBackups();
        }

        const intervals = {
            hourly: 60 * 60 * 1000,        // 1 hour
            daily: 24 * 60 * 60 * 1000,    // 24 hours
            weekly: 7 * 24 * 60 * 60 * 1000 // 7 days
        };

        const interval = intervals[frequency] || intervals.daily;

        // Create initial backup
        this.createBackup();

        // Schedule recurring backups
        this.backupInterval = setInterval(() => {
            this.createBackup();
        }, interval);

        this.isScheduled = true;
        console.log(`✓ Automatic backups scheduled (${frequency})`);
    }

    /**
     * Stop scheduled backups
     */
    stopScheduledBackups() {
        if (this.backupInterval) {
            clearInterval(this.backupInterval);
            this.backupInterval = null;
            this.isScheduled = false;
            console.log('✓ Automatic backups stopped');
        }
    }

    /**
     * List all available backups
     */
    async listBackups() {
        try {
            const files = fs.readdirSync(this.backupDir);
            const backups = files
                .filter(file => file.endsWith('.db'))
                .map(file => {
                    const filePath = path.join(this.backupDir, file);
                    const stats = fs.statSync(filePath);
                    return {
                        name: file,
                        path: filePath,
                        size: stats.size,
                        created: stats.birthtime,
                        modified: stats.mtime
                    };
                })
                .sort((a, b) => b.created - a.created);

            return backups;
        } catch (error) {
            console.error('Failed to list backups:', error);
            return [];
        }
    }

    /**
     * Restore from backup
     */
    async restoreBackup(backupPath) {
        try {
            // Read backup file
            const data = fs.readFileSync(backupPath);
            const uint8Array = new Uint8Array(data);

            // Close current database
            this.database.db.close();

            // Load backup
            const SQL = require('sql.js');
            const sqlPromise = SQL();
            const sql = await sqlPromise;
            this.database.db = new sql.Database(uint8Array);

            // Save to current database file
            await this.database.saveDatabase();

            console.log('✓ Database restored from backup:', backupPath);

            return {
                success: true,
                message: 'Database restored successfully'
            };
        } catch (error) {
            console.error('Restore failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Clean old backups (keep last 30 daily, 12 weekly)
     */
    async cleanOldBackups() {
        try {
            const backups = await this.listBackups();

            // Keep last 30 backups
            const maxBackups = 30;

            if (backups.length > maxBackups) {
                const toDelete = backups.slice(maxBackups);

                for (const backup of toDelete) {
                    fs.unlinkSync(backup.path);
                    console.log('✓ Deleted old backup:', backup.name);
                }
            }
        } catch (error) {
            console.error('Failed to clean old backups:', error);
        }
    }

    /**
     * Get backup statistics
     */
    async getStats() {
        const backups = await this.listBackups();
        const totalSize = backups.reduce((sum, b) => sum + b.size, 0);

        return {
            count: backups.length,
            totalSize,
            latestBackup: backups[0] || null,
            backupDir: this.backupDir
        };
    }
}

module.exports = BackupManager;
