; CoreG1 Pharmacy Management System - Custom NSIS Installer Script
; This script customizes the installer with professional dialogs and options

!macro customHeader
  !system "echo Custom NSIS installer for CoreG1"
!macroend

!macro customInit
  ; Custom initialization
  SetShellVarContext all
!macroend

!macro customInstall
  ; Additional installation steps
  DetailPrint "Installing CoreG1 Pharmacy Management System..."
  DetailPrint "Setting up application data directories..."
  
  ; Create application data directory
  CreateDirectory "$APPDATA\coreg1-desktop"
  CreateDirectory "$APPDATA\coreg1-desktop\backups"
  
  DetailPrint "Installation completed successfully!"
!macroend

!macro customUnInstall
  ; Custom uninstallation steps
  DetailPrint "Removing CoreG1 from your system..."
  
  ; Ask user if they want to keep application data
  MessageBox MB_YESNO|MB_ICONQUESTION "Do you want to keep your database and settings?$\n$\nClick 'Yes' to keep your data for future use.$\nClick 'No' to completely remove all data." IDYES KeepData
  
  ; Remove application data if user chose No
  RMDir /r "$APPDATA\coreg1-desktop"
  Goto Done
  
  KeepData:
    DetailPrint "Keeping user data in $APPDATA\coreg1-desktop"
  
  Done:
    DetailPrint "Uninstallation completed!"
!macroend

!macro customInstallMode
  ; Set installation mode
  DetailPrint "Configuring installation for all users..."
!macroend

; Custom page for additional options
!macro customPage
  ; You can add custom pages here if needed
!macroend

; Installer attributes
!macro customInstallerAttributes
  BrandingText "CoreG1 Pharmacy Management System"
  Caption "CoreG1 Setup"
!macroend
