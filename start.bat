@echo off
REM LangChain Starter - Startup Script for Windows

echo ========================================
echo    LangChain Starter - Starting Up
echo ========================================
echo.

REM Check if backend venv exists
if not exist "backend\venv" (
    echo Error: Python virtual environment not found!
    echo Please run setup first:
    echo   cd backend ^&^& python -m venv venv ^&^& venv\Scripts\activate ^&^& pip install -r requirements.txt
    exit /b 1
)

REM Check if node_modules exists
if not exist "node_modules" (
    echo Error: Node modules not found!
    echo Please run: npm install
    exit /b 1
)

REM Kill any existing processes on ports 8000 and 1420
echo Checking for existing processes...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8000 ^| findstr LISTENING') do (
    echo Killing existing backend on port 8000...
    taskkill /F /PID %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :1420 ^| findstr LISTENING') do (
    echo Killing existing frontend on port 1420...
    taskkill /F /PID %%a >nul 2>&1
)
timeout /t 1 /nobreak > nul

REM Start Python backend in new window
echo [1/2] Starting Python backend...
start "LangChain Backend" cmd /c "cd backend && venv\Scripts\activate && python main.py"

REM Wait for backend to start
timeout /t 3 /nobreak > nul

echo Backend running on http://localhost:8000
echo.
echo [2/2] Starting Tauri frontend...
echo Launching desktop app...
echo.
echo ========================================
echo App is ready!
echo Backend: http://localhost:8000
echo Close this window to stop
echo ========================================
echo.

REM Start Tauri frontend (blocks until closed)
npm run tauri dev

REM Backend will be stopped when you close the backend window
