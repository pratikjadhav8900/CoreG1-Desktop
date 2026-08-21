const crypto = require('crypto');
const ENCRYPTION_KEY = 'CoreG1-Inventory-2025-License-Key-Secret';
const hwid = '400062bfc26e9c0cb89e83bf91625c0e';

const hash = crypto.createHash('sha256')
    .update(hwid + ENCRYPTION_KEY)
    .digest('hex')
    .toUpperCase()
    .substring(0, 16);

const formattedKey = `COREG1-${hash.substring(0, 4)}-${hash.substring(4, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}`;

console.log("Valid fixed key for this HWID:");
console.log(formattedKey);
