@echo off
title CoreG1 - Create Distribution Package

echo ========================================
echo   CoreG1 Distribution Package Creator
echo ========================================
echo.

REM Create distribution folder
echo Creating distribution folder...
if exist "CoreG1-Distribution" rmdir /s /q "CoreG1-Distribution"
mkdir "CoreG1-Distribution"

REM Copy necessary files
echo Copying application files...
xcopy /E /I /Y "main" "CoreG1-Distribution\main\"
xcopy /E /I /Y "renderer\dist" "CoreG1-Distribution\renderer\dist\"
xcopy /E /I /Y "database" "CoreG1-Distribution\database\"
xcopy /E /I /Y "assets" "CoreG1-Distribution\assets\"
xcopy /E /I /Y "node_modules" "CoreG1-Distribution\node_modules\"

REM Copy root files
copy /Y "package.json" "CoreG1-Distribution\"
copy /Y "LICENSE.txt" "CoreG1-Distribution\"
copy /Y "START_CoreG1.bat" "CoreG1-Distribution\"

REM Create README for customers
echo Creating customer README...
(
echo ========================================
echo   CoreG1 Pharmacy Management System
echo ========================================
echo.
echo Installation Instructions:
echo.
echo 1. Extract this folder to: C:\CoreG1
echo 2. Double-click "START_CoreG1.bat"
echo 3. CoreG1 will launch automatically
echo.
echo First Time Login:
echo Username: admin
echo Password: admin123
echo.
echo Trial Period: 30 days
echo.
echo For license activation, contact support.
echo.
echo System Requirements:
echo - Windows 10/11 ^(64-bit^)
echo - 4GB RAM minimum
echo - 500MB disk space
echo.
echo Support: support@coreg1.com
echo ========================================
) > "CoreG1-Distribution\README.txt"

echo.
echo ========================================
echo   Package Created Successfully!
echo ========================================
echo.
echo Location: CoreG1-Distribution\
echo.
echo Next Steps:
echo 1. Compress "CoreG1-Distribution" folder to ZIP
echo 2. Rename to: CoreG1-v1.0.zip
echo 3. Send to customers
echo.
echo Customer extracts and runs START_CoreG1.bat
echo.
pause
