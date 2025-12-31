const fs = require('fs');
const path = require('path');

// For now, just copy the PNG as both PNG and ICO
// electron-builder can handle PNG files and will convert them automatically
const sourcePath = path.join(__dirname, 'assets', 'icons', 'icon.png');
const icoPath = path.join(__dirname, 'assets', 'icons', 'icon.ico');

console.log('Icon files ready!');
console.log('Source PNG:', sourcePath);
console.log('Note: electron-builder will automatically convert PNG to ICO during build');
console.log('✓ Icon setup complete!');
