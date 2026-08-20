const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const CryptoJS = require('crypto-js');
const { getHardwareID, getFormattedHardwareID } = require('./hardware-id');

const ENCRYPTION_KEY = 'CoreG1-Inventory-2025-License-Key-Secret';
const TRIAL_DAYS = 30;

class LicenseManager {
    constructor() {
        this.licensePath = path.join(app.getPath('userData'), 'license.dat');
        this.trialPath = path.join(app.getPath('userData'), 'trial.dat');
    }

    /**
     * Check if app is licensed
     */
    async checkLicense() {
        try {
            // Check if license file exists
            if (fs.existsSync(this.licensePath)) {
                const licenseData = this.readLicenseFile();

                if (licenseData && this.validateLicense(licenseData)) {
                    return {
                        licensed: true,
                        type: 'full',
                        message: 'Licensed'
                    };
                }
            }

            // Check trial status
            const trialStatus = this.checkTrial();

            if (trialStatus.active) {
                return {
                    licensed: true,
                    type: 'trial',
                    daysRemaining: trialStatus.daysRemaining,
                    message: `Trial: ${trialStatus.daysRemaining} days remaining`
                };
            }

            // No license and trial expired
            return {
                licensed: false,
                type: 'expired',
                message: 'Trial expired. Please enter license key.'
            };
        } catch (error) {
            console.error('License check error:', error);
            return {
                licensed: false,
                type: 'error',
                message: 'License verification failed'
            };
        }
    }

    /**
     * Activate license with key
     */
    async activateLicense(licenseKey) {
        try {
            // Validate format
            if (!this.validateKeyFormat(licenseKey)) {
                return {
                    success: false,
                    message: 'Invalid license key format'
                };
            }

            // Decrypt and validate license
            const decoded = this.decryptLicenseKey(licenseKey);

            if (!decoded) {
                return {
                    success: false,
                    message: 'Invalid license key'
                };
            }

            // Check hardware ID
            const currentHWID = getHardwareID();

            if (decoded.hardwareID !== currentHWID) {
                return {
                    success: false,
                    message: 'License key is not valid for this computer'
                };
            }

            // Check expiry (if applicable)
            if (decoded.expiry && decoded.expiry < Date.now()) {
                return {
                    success: false,
                    message: 'License key has expired'
                };
            }

            // Save license
            this.saveLicenseFile({
                key: licenseKey,
                hardwareID: currentHWID,
                activatedAt: Date.now(),
                type: decoded.type || 'perpetual'
            });

            return {
                success: true,
                message: 'License activated successfully!'
            };
        } catch (error) {
            console.error('Activation error:', error);
            return {
                success: false,
                message: 'Activation failed. Please try again.'
            };
        }
    }

    /**
     * Check trial status
     */
    checkTrial() {
        try {
            let trialData;

            if (fs.existsSync(this.trialPath)) {
                // Read existing trial data
                const encrypted = fs.readFileSync(this.trialPath, 'utf8');
                const decrypted = CryptoJS.AES.decrypt(encrypted, ENCRYPTION_KEY).toString(CryptoJS.enc.Utf8);
                trialData = JSON.parse(decrypted);

                // Verify hardware ID (prevent trial reset)
                const currentHWID = getHardwareID();
                if (trialData.hardwareID !== currentHWID) {
                    // Different computer, start new trial
                    trialData = this.startTrial();
                }
            } else {
                // Start new trial
                trialData = this.startTrial();
            }

            // Calculate days remaining
            const startDate = new Date(trialData.startDate);
            const now = new Date();
            const daysElapsed = Math.floor((now - startDate) / (1000 * 60 * 60 * 24));
            const daysRemaining = TRIAL_DAYS - daysElapsed;

            return {
                active: daysRemaining > 0,
                daysRemaining: Math.max(0, daysRemaining),
                startDate: trialData.startDate
            };
        } catch (error) {
            console.error('Trial check error:', error);
            return { active: false, daysRemaining: 0 };
        }
    }

    /**
     * Start new trial
     */
    startTrial() {
        const trialData = {
            startDate: new Date().toISOString(),
            hardwareID: getHardwareID(),
            version: '1.0.0'
        };

        // Save encrypted trial data
        const encrypted = CryptoJS.AES.encrypt(
            JSON.stringify(trialData),
            ENCRYPTION_KEY
        ).toString();

        fs.writeFileSync(this.trialPath, encrypted);

        return trialData;
    }

    /**
     * Validate license data
     */
    validateLicense(licenseData) {
        try {
            // Check hardware ID
            const currentHWID = getHardwareID();
            if (licenseData.hardwareID !== currentHWID) {
                return false;
            }

            // Check if perpetual or subscription
            if (licenseData.type === 'subscription' && licenseData.expiry) {
                if (licenseData.expiry < Date.now()) {
                    return false;
                }
            }

            return true;
        } catch (error) {
            return false;
        }
    }

    /**
     * Validate license key format
     */
    validateKeyFormat(key) {
        // Format: COREG1-XXXX-XXXX-XXXX-XXXX
        const pattern = /^COREG1-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
        return pattern.test(key);
    }

    /**
     * Decrypt/Verify license key
     */
    decryptLicenseKey(licenseKey) {
        try {
            // Remove prefix and dashes
            const keyPart = licenseKey.replace('COREG1-', '').replace(/-/g, '').toUpperCase();

            // We can't actually decode a full JSON object from 16 characters.
            // Instead, we verify if the keyPart matches the expected hash for this machine's Hardware ID.
            const crypto = require('crypto');
            const { getHardwareID } = require('./hardware-id');
            const currentHWID = getHardwareID();

            // Generate the expected 16-character signature for this hardware ID
            const expectedHash = crypto.createHash('sha256')
                .update(currentHWID + ENCRYPTION_KEY)
                .digest('hex')
                .toUpperCase()
                .substring(0, 16);

            if (keyPart === expectedHash) {
                return {
                    hardwareID: currentHWID,
                    type: 'perpetual'
                };
            }

            return null;
        } catch (error) {
            console.error('License decryption error:', error);
            return null;
        }
    }

    /**
     * Read license file
     */
    readLicenseFile() {
        try {
            const encrypted = fs.readFileSync(this.licensePath, 'utf8');
            const decrypted = CryptoJS.AES.decrypt(encrypted, ENCRYPTION_KEY).toString(CryptoJS.enc.Utf8);
            return JSON.parse(decrypted);
        } catch (error) {
            return null;
        }
    }

    /**
     * Save license file
     */
    saveLicenseFile(data) {
        const encrypted = CryptoJS.AES.encrypt(
            JSON.stringify(data),
            ENCRYPTION_KEY
        ).toString();

        fs.writeFileSync(this.licensePath, encrypted);
    }

    /**
     * Get hardware ID for display
     */
    getHardwareIDForDisplay() {
        return getFormattedHardwareID();
    }

    /**
     * Helper: Base64 to Hex
     */
    base64ToHex(str) {
        const raw = Buffer.from(str, 'base64');
        return raw.toString('hex');
    }

    /**
     * Deactivate license (for testing)
     */
    deactivate() {
        if (fs.existsSync(this.licensePath)) {
            fs.unlinkSync(this.licensePath);
        }
    }
}

module.exports = LicenseManager;
