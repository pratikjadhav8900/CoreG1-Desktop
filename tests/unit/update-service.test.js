// Test suite for CoreG1 UpdateService
const path = require('path');

// Mock Electron
jest.mock('electron', () => ({
    app: {
        getVersion: () => '1.0.0',
        getPath: () => '/tmp',
        quit: jest.fn()
    },
    BrowserWindow: {
        getAllWindows: () => []
    }
}));

// Mock electron-updater
jest.mock('electron-updater', () => ({
    autoUpdater: {
        autoDownload: false,
        autoInstallOnAppQuit: false,
        setFeedURL: jest.fn(),
        checkForUpdates: jest.fn().mockResolvedValue({}),
        downloadUpdate: jest.fn(),
        quitAndInstall: jest.fn()
    }
}));

// Mock electron-store to allow dynamic config editing during tests
let mockStoreData = {};
jest.mock('electron-store', () => {
    return jest.fn().mockImplementation(() => ({
        get: (key) => mockStoreData[key] || null,
        set: (key, value) => { mockStoreData[key] = value; },
        store: mockStoreData
    }));
});

const UpdateService = require('../../main/update-service');

describe('Update Service Unit Tests', () => {
    beforeEach(() => {
        mockStoreData = {};
        jest.clearAllMocks();
    });

    describe('compareVersions', () => {
        test('should detect newer patch version', () => {
            expect(UpdateService.compareVersions('1.0.0', '1.0.1')).toBe(1);
            expect(UpdateService.compareVersions('v1.0.0', 'v1.0.1')).toBe(1);
        });

        test('should detect newer minor version', () => {
            expect(UpdateService.compareVersions('1.0.0', '1.1.0')).toBe(1);
            expect(UpdateService.compareVersions('v1.0.0', 'v1.1.0')).toBe(1);
        });

        test('should detect newer major version', () => {
            expect(UpdateService.compareVersions('1.0.0', '2.0.0')).toBe(1);
            expect(UpdateService.compareVersions('v1.0.0', 'v2.0.0')).toBe(1);
        });

        test('should detect older version', () => {
            expect(UpdateService.compareVersions('1.0.1', '1.0.0')).toBe(-1);
            expect(UpdateService.compareVersions('1.1.0', '1.0.0')).toBe(-1);
            expect(UpdateService.compareVersions('2.0.0', '1.0.0')).toBe(-1);
        });

        test('should detect identical versions', () => {
            expect(UpdateService.compareVersions('1.0.0', '1.0.0')).toBe(0);
            expect(UpdateService.compareVersions('v1.0.0', '1.0.0')).toBe(0);
            expect(UpdateService.compareVersions('v1.0.0', 'v1.0.0')).toBe(0);
        });
    });

    describe('checkForUpdates - Mock Scenarios', () => {
        test('should return up-to-date status for mock: no-update', async () => {
            mockStoreData['mock_update_state'] = 'no-update';
            const result = await UpdateService.checkForUpdates();
            expect(result.updateAvailable).toBe(false);
            expect(result.currentVersion).toBe('v1.0.0');
            expect(result.latestVersion).toBe('v1.0.0');
        });

        test('should detect update for mock: update-available', async () => {
            mockStoreData['mock_update_state'] = 'update-available';
            const result = await UpdateService.checkForUpdates();
            expect(result.updateAvailable).toBe(true);
            expect(result.currentVersion).toBe('v1.0.0');
            expect(result.latestVersion).toBe('v1.0.1');
            expect(result.releaseNotes).toContain('CoreG1 Enterprise v1.0.1');
        });

        test('should throw offline error for mock: offline', async () => {
            mockStoreData['mock_update_state'] = 'offline';
            await expect(UpdateService.checkForUpdates()).rejects.toThrow(
                'Unable to check for updates. Please check your internet connection.'
            );
        });

        test('should throw API error for mock: error-github', async () => {
            mockStoreData['mock_update_state'] = 'error-github';
            await expect(UpdateService.checkForUpdates()).rejects.toThrow(
                'GitHub update metadata unavailable. Rate limit exceeded or server error.'
            );
        });
    });

    describe('downloadUpdate - Mock Scenarios', () => {
        test('should complete download successfully in mock state', async () => {
            mockStoreData['mock_update_state'] = 'update-available';
            const result = await UpdateService.downloadUpdate('mock-url');
            expect(result.success).toBe(true);
            expect(result.path).toBe('mock-installer-path.exe');
            expect(UpdateService.getStatus().state).toBe('downloaded');
        });

        test('should fail download in mock state download-fail', async () => {
            mockStoreData['mock_update_state'] = 'download-fail';
            await expect(UpdateService.downloadUpdate('mock-url')).rejects.toThrow(
                'Download failed: Connection reset by server.'
            );
            expect(UpdateService.getStatus().state).toBe('error');
        });

        test('should handle user cancellation', async () => {
            mockStoreData['mock_update_state'] = 'update-available';
            
            const downloadPromise = UpdateService.downloadUpdate('mock-url');
            
            // Cancel immediately
            UpdateService.cancelDownload();
            
            await expect(downloadPromise).rejects.toThrow('Download cancelled by user.');
            expect(UpdateService.getStatus().state).toBe('idle');
        });
    });

    describe('installAndRestart - Mock', () => {
        test('should call app.quit', () => {
            mockStoreData['mock_update_state'] = 'update-available';
            const { app: electronApp } = require('electron');
            
            const result = UpdateService.installAndRestart('mock-installer-path.exe');
            expect(result.success).toBe(true);
            expect(electronApp.quit).toHaveBeenCalled();
        });
    });
});
