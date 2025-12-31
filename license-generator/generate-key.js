/**
 * License Key Generator for CoreG1
 * Run this script to generate license keys for customers
 */

const CryptoJS = require('crypto-js');
const readline = require('readline');

const ENCRYPTION_KEY = 'CoreG1-Pharmacy-2025-License-Key-Secret';

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function question(query) {
    return new Promise(resolve => rl.question(query, resolve));
}

/**
 * Generate license key
 */
function generateLicenseKey(hardwareID, options = {}) {
    const licenseData = {
        hardwareID: hardwareID,
        type: options.type || 'perpetual', // perpetual or subscription
        expiry: options.expiry || null, // null for perpetual
        generatedAt: Date.now(),
        version: '1.0.0'
    };

    // Encrypt license data
    const encrypted = CryptoJS.AES.encrypt(
        JSON.stringify(licenseData),
        ENCRYPTION_KEY
    ).toString();

    // Convert to hex then base64 for compact format
    const hex = Buffer.from(encrypted).toString('hex');
    const base64 = Buffer.from(hex, 'hex').toString('base64');

    // Format as COREG1-XXXX-XXXX-XXXX-XXXX
    const keyPart = base64.substring(0, 16).toUpperCase();
    const formatted = `COREG1-${keyPart.substring(0, 4)}-${keyPart.substring(4, 8)}-${keyPart.substring(8, 12)}-${keyPart.substring(12, 16)}`;

    return formatted;
}

/**
 * Interactive license generation
 */
async function generateInteractive() {
    console.log('\n===========================================');
    console.log('  CoreG1 License Key Generator');
    console.log('===========================================\n');

    const hardwareID = await question('Enter customer Hardware ID: ');

    if (!hardwareID || hardwareID.length < 10) {
        console.log('❌ Invalid Hardware ID');
        rl.close();
        return;
    }

    const typeChoice = await question('License Type (1=Perpetual, 2=Subscription): ');
    const type = typeChoice === '2' ? 'subscription' : 'perpetual';

    let expiry = null;
    if (type === 'subscription') {
        const months = await question('Subscription duration (months): ');
        const monthsNum = parseInt(months) || 12;
        expiry = Date.now() + (monthsNum * 30 * 24 * 60 * 60 * 1000);
    }

    const customerName = await question('Customer Name (optional): ');

    console.log('\n-------------------------------------------');
    console.log('Generating license key...\n');

    const licenseKey = generateLicenseKey(hardwareID, { type, expiry });

    console.log('✅ License Key Generated!\n');
    console.log('===========================================');
    console.log(`Customer: ${customerName || 'N/A'}`);
    console.log(`Hardware ID: ${hardwareID}`);
    console.log(`Type: ${type}`);
    if (expiry) {
        console.log(`Expires: ${new Date(expiry).toLocaleDateString()}`);
    }
    console.log('-------------------------------------------');
    console.log(`LICENSE KEY: ${licenseKey}`);
    console.log('===========================================\n');

    // Save to file
    const fs = require('fs');
    const record = {
        customer: customerName,
        hardwareID,
        licenseKey,
        type,
        expiry: expiry ? new Date(expiry).toISOString() : null,
        generatedAt: new Date().toISOString()
    };

    const logFile = 'license-records.json';
    let records = [];

    if (fs.existsSync(logFile)) {
        records = JSON.parse(fs.readFileSync(logFile, 'utf8'));
    }

    records.push(record);
    fs.writeFileSync(logFile, JSON.stringify(records, null, 2));

    console.log(`📝 Record saved to ${logFile}\n`);

    rl.close();
}

// Run if called directly
if (require.main === module) {
    generateInteractive().catch(console.error);
}

module.exports = { generateLicenseKey };
