# Building the CoreG1 Windows Installer (single EXE)

This document records the exact steps used to produce the distributable installer `CoreG1-Setup-1.0.0.exe` from this repository. Keep this file with the project so future updates can follow the same steps.

## Summary of approach
- Preferred `electron-builder` for full packaging into `dist-installer/win-unpacked`.
- When `electron-builder` extraction failed locally (7zip symlink privilege errors), I created an NSIS installer that packages the already-built `win-unpacked` folder into one EXE.

## Files I changed/added
- `package.json` — set `compression: "store"` and changed Windows `target` to `nsis` to prefer an NSIS installer and avoid electron-builder compression steps.
- `installer/CoreG1-installer.nsi` — NSIS script that packages `dist-installer/win-unpacked` into a single installer, creates Desktop and Start Menu shortcuts and an uninstaller.
- `installer/README.md` — (temporary) build notes while debugging (removed per request).
- `installer` folder contains the NSIS script and README; final installer moved to `release/CoreG1-Setup-1.0.0.exe`.

## Exact commands I ran (in order)

1) Install dependencies and attempt electron-builder (this produces `dist-installer/win-unpacked`):

```powershell
cd D:\CoreG1-Desktop
# install deps
npm ci
# build renderer and run electron-builder (may attempt to download tools)
npm run build:win
```

Notes: electron-builder may download helper archives and use 7-Zip. On this machine the extraction failed with:
`ERROR: Cannot create symbolic link : A required privilege is not held by the client.`
This is a Windows symlink privilege issue when extracting the downloaded binaries. Workarounds: run build in an elevated (Administrator) PowerShell, enable Developer Mode (allow non-elevated symlinks), or whitelist the project in antivirus.

2) Create an NSIS installer that packages the already-created `win-unpacked` folder.

Script path (added): `installer/CoreG1-installer.nsi` (already present in repo).

To install NSIS (if needed):

```powershell
# Preferred: winget
winget install --id NSIS.NSIS -e --accept-package-agreements --accept-source-agreements
# or using chocolatey:
choco install nsis -y
```

To compile the NSIS installer:

```powershell
cd D:\CoreG1-Desktop\installer
# If makensis is on PATH:
makensis CoreG1-installer.nsi
# or use full path (example on this machine):
"C:\\Program Files (x86)\\NSIS\\Bin\\makensis.exe" CoreG1-installer.nsi
```

Output: `CoreG1-Setup-1.0.0.exe` in the `installer` folder. I then moved it to `release/`:

```powershell
New-Item -ItemType Directory -Force -Path 'D:\CoreG1-Desktop\release'
Move-Item -Path 'D:\CoreG1-Desktop\installer\CoreG1-Setup-1.0.0.exe' -Destination 'D:\CoreG1-Desktop\release\' -Force
```

## NSIS script notes
- The NSIS script uses `File /r "..\\dist-installer\\win-unpacked\\*"` to include all app files at compile time (script located in `installer/`).
- `RequestExecutionLevel admin` is used to ensure installer can write to `Program Files` and create Start Menu shortcuts. To make a per-user installer, remove that line and change `InstallDir` to `$LOCALAPPDATA\\${PRODUCT_NAME}`.
- The script creates a desktop shortcut and an uninstaller `uninstall.exe` in the install folder.

## Why this approach
- Packaging the already-built `win-unpacked` folder avoids re-running electron-builder's download/extraction steps that caused 7zip/symlink problems.
- The app's JS is still packaged inside an ASAR archive (set by `asar: true` in `package.json`), so source files are not trivially accessible.

## Troubleshooting & common issues
- 7-Zip extraction errors (symlink privilege): run PowerShell as Administrator or enable Developer Mode in Windows Settings.
- Antivirus can block tool downloads/extractions — whitelist the project folder or temporarily disable AV.
- If you want to continue using `electron-builder` to produce the installer automatically, ensure `7z.exe` is on PATH (install 7-Zip) and run the build elevated.

## Signing the EXE
- The produced installer is unsigned. To avoid Windows SmartScreen warnings provide a code-signing certificate and update `package.json` / electron-builder signing settings. Signing is separate and requires a certificate (.pfx) and private key (or an EV code-signing process).

## Where the final installer is
- `release/CoreG1-Setup-1.0.0.exe`

## License key generation reminder
- License keys are generated with `license-generator/generate-key.js`. Keep the license secret (`ENCRYPTION_KEY`) off source control (use an environment variable) and generate keys on a secure machine.

---

If you want, I can also:
- Add an automated `make-installer` script that runs the renderer build, electron-builder, and falls back to NSIS packaging if electron-builder fails.
- Add a small `scripts/package-installer.ps1` that automates the NSIS compile and moves the EXE to `release/`.
