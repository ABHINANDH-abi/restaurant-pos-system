@echo off
title Persian Darbar POS Installer & Setup
echo ===================================================
echo   Persian Darbar POS Installer & Database Seeder
echo ===================================================
echo.

:: Check for Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed!
    echo Please download and install Node.js from https://nodejs.org/ before running this setup.
    pause
    exit /b
)
echo [OK] Node.js detected.

:: Install backend dependencies
echo.
echo Installing Backend dependencies...
cd server
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install backend dependencies.
    pause
    exit /b
)
echo [OK] Backend dependencies installed.

:: Push prisma schema to PostgreSQL
echo.
echo Syncing schema database with PostgreSQL...
call npx prisma db push
if %errorlevel% neq 0 (
    echo [ERROR] Failed to push database schema.
    echo Please make sure PostgreSQL is running and the DATABASE_URL in server/.env is correct.
    pause
    exit /b
)
echo [OK] Database schema synchronized.

:: Seed database products
echo.
echo Seeding initial product catalog and users...
call node seed.js
echo [OK] Seeding complete.

:: Install frontend dependencies
echo.
echo Installing Frontend dependencies...
cd ../client
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install frontend dependencies.
    pause
    exit /b
)
echo [OK] Frontend dependencies installed.

:: Convert logo.jpg to logo.ico natively using PowerShell
echo.
echo Generating application icon...
powershell -Command "Add-Type -AssemblyName System.Drawing; $image = [System.Drawing.Image]::FromFile('%~dp0client\public\logo.jpg'); $bitmap = New-Object System.Drawing.Bitmap($image, 64, 64); $iconHandle = $bitmap.GetHicon(); $icon = [System.Drawing.Icon]::FromHandle($iconHandle); $stream = New-Object System.IO.FileStream('%~dp0client\public\logo.ico', [System.IO.FileMode]::Create); $icon.Save($stream); $stream.Close(); $bitmap.Dispose(); $image.Dispose()"
echo [OK] Application icon generated.

:: Create Desktop Shortcut dynamically with the custom icon
echo.
echo Creating Desktop Shortcut...
powershell -Command "$WshShell = New-Object -ComObject WScript.Shell; $Shortcut = $WshShell.CreateShortcut([System.IO.Path]::Combine([System.Environment]::GetFolderPath('Desktop'), 'Persian Darbar.lnk')); $Shortcut.TargetPath = '%~dp0Persian Darbar.vbs'; $Shortcut.WorkingDirectory = '%~dp0'; $Shortcut.IconLocation = '%~dp0client\public\logo.ico'; $Shortcut.Save()"
echo [OK] Desktop Shortcut "Persian Darbar" created.

:: Add Windows Firewall rules for local network access (Ports 5000 & 5173)
echo.
echo Adding Windows Firewall rules for POS Server (Ports 5000 & 5173)...
echo Note: This will prompt for Administrator permission to configure the firewall.
powershell -Command "Start-Process powershell -ArgumentList '-NoProfile -ExecutionPolicy Bypass -Command New-NetFirewallRule -DisplayName \"Persian Qureshi Mandi POS Server\" -Direction Inbound -LocalPort 5000,5173 -Protocol TCP -Action Allow' -Verb RunAs"
echo [OK] Firewall configuration request sent.

echo.
echo ===================================================
echo Setup successful! You can now start the app using:
echo Double-click the "Persian Darbar" shortcut on your Desktop.
echo ===================================================
pause
