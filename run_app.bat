@echo off
title Persian Darbar POS Launcher
echo Starting Persian Darbar POS System...
echo =======================================
echo.

:: Start the backend server in a new window
echo Starting Backend Server on port 5000...
start "Persian Darbar Backend" cmd /k "cd server && npm run dev"

:: Start the frontend client in a new window
echo Starting Frontend Client...
start "Persian Darbar Frontend" cmd /k "cd client && npm run dev"

echo.
echo Waiting for servers to initialize...
ping 127.0.0.1 -n 4 >nul

echo Opening Persian Darbar POS in Standalone Desktop Mode...
start chrome --app=http://localhost:5173 || start msedge --app=http://localhost:5173 || start http://localhost:5173

echo.
echo =======================================
echo Both servers have been launched in separate terminal windows.
echo - Backend: http://localhost:5000
echo - Frontend: http://localhost:5173 (or your local network IP)
echo =======================================
pause

