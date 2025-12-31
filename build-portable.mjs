// Manual build script to create ASAR-protected portable distribution
import { createPackage } from '@electron/asar';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.join(__dirname, 'dist-installer', 'win-unpacked');
const resourcesDir = path.join(distDir, 'resources');
const appDir = path.join(resourcesDir, 'app');
const asarFile = path.join(resourcesDir, 'app.asar');

async function buildPortable() {
    console.log('🚀 Building CoreG1 Portable Distribution...\n');

    // Step 1: Create app directory structure
    console.log('📁 Step 1: Creating app directory...');
    await fs.ensureDir(appDir);

    // Step 2: Copy main process files
    console.log('📦 Step 2: Copying main process files...');
    await fs.copy('main', path.join(appDir, 'main'));

    // Step 3: Copy renderer build
    console.log('🎨 Step 3: Copying renderer build...');
    await fs.copy('renderer/dist', path.join(appDir, 'renderer', 'dist'));

    // Step 4: Copy package.json
    console.log('📄 Step 4: Copying package.json...');
    const pkgData = await fs.readJSON('./package.json');
    const appPkg = {
        name: pkgData.name,
        version: pkgData.version,
        main: pkgData.main,
        description: pkgData.description,
        author: pkgData.author,
        license: pkgData.license
    };
    await fs.writeJSON(path.join(appDir, 'package.json'), appPkg, { spaces: 2 });

    // Step 5: Copy database schema
    console.log('🗄️  Step 5: Copying database schema...');
    await fs.ensureDir(path.join(appDir, 'database'));
    await fs.copy('database/schema.sql', path.join(appDir, 'database', 'schema.sql'));

    // Step 6: Copy assets
    console.log('🎨 Step 6: Copying assets...');
    await fs.copy('assets', path.join(appDir, 'assets'));

    // Step 7: Copy node_modules (only required ones)
    console.log('📚 Step 7: Copying required node_modules...');
    const requiredModules = ['crypto-js', 'electron-store', 'node-machine-id'];
    await fs.ensureDir(path.join(appDir, 'node_modules'));
    for (const mod of requiredModules) {
        await fs.copy(
            path.join('node_modules', mod),
            path.join(appDir, 'node_modules', mod)
        );
    }

    // Step 8: Create ASAR archive
    console.log('🔒 Step 8: Creating ASAR archive (code protection)...');
    await createPackage(appDir, asarFile);

    // Step 9: Remove unprotected app directory
    console.log('🧹 Step 9: Removing unprotected files...');
    await fs.remove(appDir);

    console.log('\n✅ Build Complete!');
    console.log(`\n📦 Portable Distribution: ${distDir}`);
    console.log(`🔒 Protected Code: ${asarFile}`);
    console.log(`\n🎉 Your application is ready to distribute!`);
    console.log(`   Send the entire folder: ${distDir}`);
    console.log(`   Users can run: CoreG1.exe`);
}

buildPortable().catch(err => {
    console.error('❌ Build failed:', err);
    process.exit(1);
});
