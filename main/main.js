const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Store = require('electron-store');
const { setupDatabase, getDatabase } = require('./database');
const { registerIpcHandlers } = require('./ipc-handlers');
const BackupManager = require('./backup-manager');
const AlertManager = require('./alert-manager');
const LicenseManager = require('./license-manager');

// Initialize electron-store for settings
const store = new Store();

let mainWindow;
let backupManager;
let alertManager;
let licenseManager;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1200,
        minHeight: 700,
        backgroundColor: '#1e293b',
        icon: path.join(__dirname, '../assets/icons/icon.png'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
            webSecurity: false // Allow loading local resources (file://)
        },
        frame: true,
        titleBarStyle: 'default',
        show: false // Don't show until ready
    });

    // Load the app
    const isDev = !app.isPackaged;
    const distPath = path.join(__dirname, '../renderer/dist/index.html');
    const fs = require('fs');

    if (isDev && process.env.VITE_DEV !== 'false') {
        mainWindow.loadURL('http://localhost:5173').catch(() => {
            console.log('Dev server not available, checking for dist files...');
            if (fs.existsSync(distPath)) {
                mainWindow.loadFile(distPath);
            } else {
                console.error('Dist files not found. Please run "npm run build" in renderer folder.');
            }
        });
        // Open DevTools in dev mode only when VITE server is running
        // mainWindow.webContents.openDevTools();
    } else {
        if (fs.existsSync(distPath)) {
            mainWindow.loadFile(distPath);
        } else {
            console.error('Production build not found. Please run "npm run build" in renderer folder.');
            // Fallback to dev server just in case
            mainWindow.loadURL('http://localhost:5173').catch(() => {
                app.quit();
            });
        }
    }

    // Show window when ready
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

// App lifecycle
app.whenReady().then(async () => {
    try {
        // Initialize database
        await setupDatabase();

        // Initialize managers
        const database = getDatabase();
        backupManager = new BackupManager(database);
        alertManager = new AlertManager(database);

        await backupManager.init();
        await alertManager.init();

        // Schedule automatic backups (daily at 2 AM)
        backupManager.scheduleBackups('daily');

        // Start alert checks (every hour)
        alertManager.startPeriodicChecks(60);

        // Initialize license manager
        licenseManager = new LicenseManager();
        const licenseStatus = await licenseManager.checkLicense();

        console.log(`✓ License Status: ${licenseStatus.message}`);

        // Register IPC handlers
        registerIpcHandlers(ipcMain, { backupManager, alertManager, licenseManager });

        // Create window
        createWindow();

        console.log('✓ CoreG1 Desktop Application started successfully');
        console.log('✓ Automatic backups enabled (daily)');
        console.log('✓ Stock alerts enabled (hourly checks)');
    } catch (error) {
        console.error('Failed to start application:', error);
        app.quit();
    }
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

// Handle app errors
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (error) => {
    console.error('Unhandled Rejection:', error);
});
