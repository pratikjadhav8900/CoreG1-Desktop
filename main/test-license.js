const LicenseManager = require('./license-manager');
const manager = new LicenseManager();

async function test() {
    const key = 'COREG1-A204-A55D-73A1-ACAA';
    console.log("Testing key:", key);
    const result = await manager.activateLicense(key);
    console.log("Result:", result);
}

test();
