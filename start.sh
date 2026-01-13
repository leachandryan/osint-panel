#!/bin/bash

# LangChain Starter - Startup Script
# This script starts both the Python backend and Tauri frontend

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}╔════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║   LangChain Starter - Starting Up     ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════╝${NC}"
echo ""

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# Source cargo environment if it exists
if [ -f "$HOME/.cargo/env" ]; then
    source "$HOME/.cargo/env"
fi

# Check if cargo is available
if ! command -v cargo &> /dev/null; then
    echo -e "${RED}Error: Rust/Cargo not found!${NC}"
    echo "Please install Rust from: https://rustup.rs/"
    echo "Or run: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh"
    exit 1
fi

# Check if backend venv exists
if [ ! -d "backend/venv" ]; then
    echo -e "${RED}Error: Python virtual environment not found!${NC}"
    echo "Please run setup first:"
    echo "  cd backend && python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt"
    exit 1
fi

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo -e "${RED}Error: Node modules not found!${NC}"
    echo "Please run: npm install"
    exit 1
fi

# Kill any existing processes on ports 8000 and 1420
echo -e "${BLUE}Checking for existing processes...${NC}"
BACKEND_RUNNING=$(lsof -ti:8000 2>/dev/null)
FRONTEND_RUNNING=$(lsof -ti:1420 2>/dev/null)

if [ ! -z "$BACKEND_RUNNING" ] || [ ! -z "$FRONTEND_RUNNING" ]; then
    echo -e "${BLUE}Found existing processes, cleaning up...${NC}"

    if [ ! -z "$BACKEND_RUNNING" ]; then
        kill -9 $BACKEND_RUNNING 2>/dev/null
        echo -e "${GREEN}✓ Killed existing backend (port 8000)${NC}"
    fi

    if [ ! -z "$FRONTEND_RUNNING" ]; then
        kill -9 $FRONTEND_RUNNING 2>/dev/null
        echo -e "${GREEN}✓ Killed existing frontend (port 1420)${NC}"
    fi

    # Also kill any lingering python main.py or vite processes
    pkill -f "python main.py" 2>/dev/null
    pkill -f "vite" 2>/dev/null

    sleep 1
fi

# Function to cleanup background processes on exit
cleanup() {
    echo ""
    echo -e "${BLUE}Shutting down...${NC}"
    if [ ! -z "$BACKEND_PID" ]; then
        kill $BACKEND_PID 2>/dev/null
        echo -e "${GREEN}✓ Backend stopped${NC}"
    fi
    exit 0
}

# Set up trap to cleanup on Ctrl+C
trap cleanup SIGINT SIGTERM

# Start Python backend
echo -e "${BLUE}[1/2] Starting Python backend...${NC}"
cd backend
source venv/bin/activate
python main.py &
BACKEND_PID=$!
cd ..

# Wait a moment for backend to start
sleep 2

# Check if backend is running
if curl -s http://localhost:8000/ > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Backend running on http://localhost:8000${NC}"
else
    echo -e "${RED}✗ Backend failed to start${NC}"
    kill $BACKEND_PID 2>/dev/null
    exit 1
fi

echo ""
echo -e "${BLUE}[2/2] Starting Tauri frontend...${NC}"
echo -e "${GREEN}✓ Launching desktop app...${NC}"
echo ""
echo -e "${BLUE}════════════════════════════════════════${NC}"
echo -e "${GREEN}App is ready!${NC}"
echo -e "Backend: http://localhost:8000"
echo -e "Press Ctrl+C to stop"
echo -e "${BLUE}════════════════════════════════════════${NC}"
echo ""

# Start Tauri frontend (this runs in foreground)
npm run tauri dev

# Cleanup when frontend exits
cleanup
