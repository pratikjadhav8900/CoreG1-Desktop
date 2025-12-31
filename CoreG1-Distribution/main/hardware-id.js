const { machineIdSync } = require('node-machine-id');
const os = require('os');
const crypto = require('crypto');

/**
 * Get unique hardware ID for this machine
 * Combines machine ID with network MAC address
 */
function getHardwareID() {
    try {
        // Get machine ID (motherboard/CPU based)
        const machineId = machineIdSync({ original: true });

        // Get MAC address
        const networkInterfaces = os.networkInterfaces();
        let macAddress = '';

        for (const interfaceName in networkInterfaces) {
            const interfaces = networkInterfaces[interfaceName];
            for (const iface of interfaces) {
                if (!iface.internal && iface.mac !== '00:00:00:00:00:00') {
                    macAddress = iface.mac;
                    break;
                }
            }
            if (macAddress) break;
        }

        // Create hash combining both
        const combined = `${machineId}-${macAddress}`;
        const hash = crypto.createHash('sha256').update(combined).digest('hex');

        return hash.substring(0, 32); // First 32 characters
    } catch (error) {
        console.error('Error getting hardware ID:', error);
        // Fallback to machine ID only
        return machineIdSync({ original: true });
    }
}

/**
 * Get formatted hardware ID for display
 */
function getFormattedHardwareID() {
    const hwid = getHardwareID();
    // Format as XXXX-XXXX-XXXX-XXXX
    return hwid.match(/.{1,4}/g).slice(0, 4).join('-').toUpperCase();
}

module.exports = {
    getHardwareID,
    getFormattedHardwareID
};
