# LangChain Starter

A cross-platform desktop application that provides a ChatGPT-like interface with multi-AI provider support and local file system access. Built with Tauri + React frontend and Python LangChain backend.

Chat with Claude, GPT, or Gemini while browsing and attaching local files and directories for AI-powered code assistance.

## Quick Installation

### Linux

```bash
# Install Rust (if not already installed)
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env

# Install dependencies
sudo apt-get update
sudo apt-get install -y libwebkit2gtk-4.0-dev build-essential curl wget file libssl-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev

# Clone and setup
git clone https://github.com/yourusername/langchain-starter.git
cd langchain-starter
npm install

# Setup Python backend
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cd ..

# Run the app
npm run tauri dev
```

### macOS

```bash
# Install Homebrew (if not already installed)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env

# Clone and setup
git clone https://github.com/yourusername/langchain-starter.git
cd langchain-starter
npm install

# Setup Python backend
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cd ..

# Run the app
npm run tauri dev
```

### Windows

```powershell
# Install Rust from https://rustup.rs/
# Download and run rustup-init.exe

# Install Microsoft Visual Studio C++ Build Tools
# Download from: https://visualstudio.microsoft.com/visual-cpp-build-tools/

# Clone and setup
git clone https://github.com/yourusername/langchain-starter.git
cd langchain-starter
npm install

# Setup Python backend
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
cd ..

# Run the app
npm run tauri dev
```

## Usage

### Quick Start (Recommended)

Use the startup script to automatically start both backend and frontend:

**Linux/Mac:**
```bash
./start.sh
```

**Windows:**
```
start.bat
```

The script will:
- Check for existing processes and kill them automatically
- Start the Python backend on http://localhost:8000
- Launch the Tauri desktop application
- Handle cleanup when you press Ctrl+C

### Manual Start (Alternative)

If you prefer to start components separately:

1. Start the Python backend:
```bash
cd backend
source venv/bin/activate  # or venv\Scripts\activate on Windows
python main.py
```

2. Start the Tauri app (in a new terminal):
```bash
npm run tauri dev
```

### First Time Setup

1. Create an account on the login screen
2. Navigate to Settings (gear icon)
3. Add your API keys:
   - Anthropic API key (starts with `sk-ant-`)
   - OpenAI API key (starts with `sk-`)
   - Google API key
4. Start chatting!

### Using File Attachments

1. Click the "Files" button in the toolbar
2. Browse to a directory
3. Select individual files or click "Add All Files"
4. Send a message - files will be included as context
5. The AI can now reference and analyze your files

## API Keys

Obtain API keys from:
- [Anthropic Console](https://console.anthropic.com/)
- [OpenAI Platform](https://platform.openai.com/)
- [Google AI Studio](https://makersuite.google.com/app/apikey)

## Features Implemented

### User Interface
- **ChatGPT-like Interface**: Clean, modern chat UI with message history
- **User Authentication**: Local account creation with login/logout functionality
- **Model Selection**: Switch between Claude (Anthropic), GPT (OpenAI), and Gemini (Google)
- **Chat History**: Auto-save conversations with load, delete, and export capabilities
- **Export Options**: Export conversations as JSON or Markdown

### File System Integration
- **File Browser**: Browse local directories with tree navigation
- **File Selection**: Select individual files or entire directories
- **File Attachments**: Attach files to messages for AI context
- **Smart Filtering**: Automatically filters node_modules, .git, and hidden files
- **Size Limits**: 10MB per file limit for safety

### Backend Integration
- **Multi-AI Support**: Integrated Claude, GPT, and Gemini via LangChain
- **File Context**: Files are automatically formatted into AI prompts
- **API Key Management**: Secure local storage of API keys
- **Error Handling**: User-friendly error messages for API failures
- **Streaming Ready**: Backend supports streaming responses (SSE)

### Security
- **Local Storage**: All data stored locally in Tauri's app data directory
- **Password Hashing**: Simple hash for local authentication
- **API Key Storage**: Keys stored locally, never sent to unauthorized endpoints
- **CORS Protection**: Backend restricted to Tauri origins only

## Contributing

This is a starter template - feel free to fork and customize for your needs.

## License

MIT

---

## Technical Details

### High-Level Architecture

The app uses a three-tier architecture:
1. **Tauri Desktop App** - Native desktop wrapper with Rust backend for file system access and local storage
2. **React Frontend** - Chat UI, file browser, and settings interface
3. **Python Backend** - FastAPI server that integrates with AI providers via LangChain

Data flow: User sends message → Frontend loads API key from local storage → Request sent to Python backend → Backend formats file context and forwards to AI provider → Response returned to user

### Tech Stack

**Frontend**: Tauri 2.x (Rust) + React 18 + TypeScript + Vite
**Backend**: FastAPI + LangChain + Pydantic + Uvicorn
**Storage**: Local JSON files in Tauri's app data directory

