const { app, BrowserWindow } = require('electron');
const Store = require('electron-store');

const store = new Store();

// Default GitHub repo settings loaded from package.json if available
let DEFAULT_OWNER = 'YOUR_GITHUB_OWNER';
let DEFAULT_REPO = 'YOUR_GITHUB_REPO';

try {
    const pkg = require('../package.json');
    if (pkg && pkg.build && pkg.build.publish) {
        DEFAULT_OWNER = pkg.build.publish.owner || DEFAULT_OWNER;
        DEFAULT_REPO = pkg.build.publish.repo || DEFAULT_REPO;
    }
} catch (err) {
    console.error('Failed to load publish settings from package.json:', err.message);
}

function cleanUpdaterError(err) {
    const msg = err && err.message ? err.message : String(err);
    if (msg.includes('ENOTFOUND') || msg.includes('EAI_AGAIN') || msg.includes('offline')) {
        return 'Unable to check for updates. Please check your internet connection.';
    }
    if (msg.includes('404')) {
        return 'Update check failed: GitHub release metadata not found (404). Please verify that the repository settings are correct.';
    }
    return msg.split('\n')[0] || 'GitHub unavailable or release metadata missing.';
}

let autoUpdaterInstance = null;
function getAutoUpdater() {
    if (!autoUpdaterInstance) {
        const { autoUpdater } = require('electron-updater');
        autoUpdater.autoDownload = false;
        autoUpdater.autoInstallOnAppQuit = false;
        autoUpdater.forceDevUpdateConfig = true;
        autoUpdaterInstance = autoUpdater;
    }
    return autoUpdaterInstance;
}

let currentCancellationToken = null;
let downloadState = {
    state: 'idle', // 'idle', 'downloading', 'downloaded', 'error'
    percent: 0,
    downloadPath: null,
    error: null
};

// Send progress update to renderer window
function sendProgressToWindow(percent) {
    const windows = BrowserWindow.getAllWindows();
    const activeWin = windows.find(win => !win.isDestroyed());
    if (activeWin) {
        activeWin.webContents.send('update:download-progress', percent);
    }
}

// Helper to increment patch version for mocks
function incrementPatchVersion(version) {
    const parts = version.replace(/^v/, '').split('.');
    if (parts.length === 3) {
        return `v${parts[0]}.${parts[1]}.${parseInt(parts[2], 10) + 1}`;
    }
    return `${version}.1`;
}

// Compare semantic versions (MAJOR.MINOR.PATCH)
// Returns: 1 if latest is newer, -1 if current is newer, 0 if identical
function compareVersions(current, latest) {
    const clean = (v) => v.replace(/^v/, '').split('.').map(v => parseInt(v, 10) || 0);
    const cParts = clean(current);
    const lParts = clean(latest);

    for (let i = 0; i < 3; i++) {
        const c = cParts[i] || 0;
        const l = lParts[i] || 0;
        if (l > c) return 1;
        if (c > l) return -1;
    }
    return 0;
}

// Main Service Implementation
const UpdateService = {
    // Check for updates
    async checkForUpdates() {
        const mockState = store.get('mock_update_state') || null;
        const currentVersion = `v${app.getVersion()}`;

        // 1. Handle mock states for testing (development mode)
        if (mockState) {
            if (mockState === 'offline') {
                throw new Error('Unable to check for updates. Please check your internet connection.');
            }
            if (mockState === 'error-github') {
                throw new Error('GitHub update metadata unavailable. Rate limit exceeded or server error.');
            }
            if (mockState === 'no-update') {
                return {
                    updateAvailable: false,
                    currentVersion,
                    latestVersion: currentVersion,
                    releaseNotes: 'You are running the latest version.'
                };
            }
            if (mockState === 'update-available' || mockState === 'download-fail') {
                const latestVersion = incrementPatchVersion(currentVersion);
                return {
                    updateAvailable: true,
                    currentVersion,
                    latestVersion,
                    releaseNotes: `### CoreG1 Enterprise ${latestVersion}\n\n- Fix minor billing edge cases\n- Improve performance of ledger queries\n- Add print layouts support for GST invoices\n- Update SQLite database schema integrity validations`,
                    downloadUrl: 'mock-download-url'
                };
            }
        }

        // 2. Live production check using electron-updater
        const owner = store.get('update_github_owner') || DEFAULT_OWNER;
        const repo = store.get('update_github_repo') || DEFAULT_REPO;
        const autoUpdater = getAutoUpdater();

        try {
            autoUpdater.setFeedURL({
                provider: 'github',
                owner: owner,
                repo: repo
            });
        } catch (err) {
            console.error('Error setting autoUpdater feed URL:', err.message);
        }

        return new Promise((resolve, reject) => {
            const onAvailable = (info) => {
                cleanup();
                const latestVersion = info.version.startsWith('v') ? info.version : `v${info.version}`;
                const hasUpdate = compareVersions(currentVersion, latestVersion) > 0;
                
                resolve({
                    updateAvailable: hasUpdate,
                    currentVersion,
                    latestVersion,
                    releaseNotes: info.releaseNotes || info.note || 'No release notes provided.'
                });
            };

            const onNotAvailable = (info) => {
                cleanup();
                const latestVersion = info.version.startsWith('v') ? info.version : `v${info.version}`;
                resolve({
                    updateAvailable: false,
                    currentVersion,
                    latestVersion,
                    releaseNotes: 'You are running the latest version.'
                });
            };

            const onError = (err) => {
                cleanup();
                reject(new Error(cleanUpdaterError(err)));
            };

            const cleanup = () => {
                autoUpdater.removeListener('update-available', onAvailable);
                autoUpdater.removeListener('update-not-available', onNotAvailable);
                autoUpdater.removeListener('error', onError);
            };

            autoUpdater.on('update-available', onAvailable);
            autoUpdater.on('update-not-available', onNotAvailable);
            autoUpdater.on('error', onError);

            autoUpdater.checkForUpdates().catch(err => {
                cleanup();
                reject(new Error(cleanUpdaterError(err)));
            });
        });
    },

    // Download update installer
    async downloadUpdate(downloadUrl) {
        const mockState = store.get('mock_update_state') || null;

        // Reset state
        downloadState = {
            state: 'downloading',
            percent: 0,
            downloadPath: null,
            error: null
        };
        sendProgressToWindow(0);

        // 1. Handle mock states
        if (mockState) {
            return new Promise((resolve, reject) => {
                let currentPercent = 0;
                const interval = setInterval(() => {
                    if (downloadState.state !== 'downloading') {
                        clearInterval(interval);
                        return;
                    }

                    currentPercent += 10;
                    downloadState.percent = currentPercent;
                    sendProgressToWindow(currentPercent);

                    // Simulate download failure
                    if (mockState === 'download-fail' && currentPercent === 40) {
                        clearInterval(interval);
                        const err = new Error('Download failed: Connection reset by server.');
                        downloadState.state = 'error';
                        downloadState.error = err.message;
                        reject(err);
                        return;
                    }

                    if (currentPercent >= 100) {
                        clearInterval(interval);
                        downloadState.state = 'downloaded';
                        downloadState.downloadPath = 'mock-installer-path.exe';
                        resolve({ success: true, path: 'mock-installer-path.exe' });
                    }
                }, 300);

                currentCancellationToken = {
                    cancel: () => {
                        clearInterval(interval);
                        downloadState.state = 'idle';
                        downloadState.percent = 0;
                        const err = new Error('Download cancelled by user.');
                        downloadState.error = err.message;
                        reject(err);
                    }
                };
            });
        }

        // 2. Live production download using electron-updater
        const autoUpdater = getAutoUpdater();
        return new Promise((resolve, reject) => {
            const onProgress = (progressObj) => {
                const percent = Math.round(progressObj.percent);
                downloadState.percent = percent;
                sendProgressToWindow(percent);
            };

            const onDownloaded = (info) => {
                cleanup();
                downloadState.state = 'downloaded';
                resolve({ success: true });
            };

            const onError = (err) => {
                cleanup();
                downloadState.state = 'error';
                downloadState.error = err.message;
                reject(err);
            };

            const cleanup = () => {
                autoUpdater.removeListener('download-progress', onProgress);
                autoUpdater.removeListener('update-downloaded', onDownloaded);
                autoUpdater.removeListener('error', onError);
                currentCancellationToken = null;
            };

            autoUpdater.on('download-progress', onProgress);
            autoUpdater.on('update-downloaded', onDownloaded);
            autoUpdater.on('error', onError);

            const { CancellationToken } = require('electron-updater');
            currentCancellationToken = new CancellationToken();

            autoUpdater.downloadUpdate(currentCancellationToken).catch(err => {
                cleanup();
                reject(err);
            });
        });
    },

    // Cancel active download
    cancelDownload() {
        const mockState = store.get('mock_update_state') || null;

        if (mockState) {
            if (currentCancellationToken) {
                currentCancellationToken.cancel();
                currentCancellationToken = null;
                return { success: true };
            }
        } else {
            if (currentCancellationToken) {
                currentCancellationToken.cancel();
                currentCancellationToken = null;
                downloadState.state = 'idle';
                downloadState.percent = 0;
                return { success: true };
            }
        }
        return { success: false, message: 'No active download to cancel.' };
    },

    // Get current download status (for resuming views when switching tabs)
    getStatus() {
        return downloadState;
    },

    // Launch installer and quit CoreG1
    installAndRestart(installerPath) {
        const mockState = store.get('mock_update_state') || null;
        if (mockState) {
            console.log(`[Mock Update] Spawning installer: ${installerPath} and quitting application.`);
            app.quit();
            return { success: true };
        }

        // Live production installation
        console.log('Spawning update installer via autoUpdater.quitAndInstall()');
        const autoUpdater = getAutoUpdater();
        autoUpdater.quitAndInstall();
        return { success: true };
    },

    // Helper to run comparisons directly (exported for testing)
    compareVersions
};

module.exports = UpdateService;
