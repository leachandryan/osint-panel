# LangChain Starter

A cross-platform desktop application (Mac/Linux/Windows) built with Tauri and React that provides a ChatGPT-like interface with local file system access. Integrates Python LangChain for multi-AI provider support, enabling chat conversations with the ability to open and browse local directories and repositories.

## Overview

This starter project provides a lightweight desktop application that connects to LangChain and allows users to seamlessly switch between different AI providers:
- **Anthropic Claude** (Claude 3.5 Sonnet, Claude 3 Opus, etc.)
- **OpenAI ChatGPT** (GPT-4, GPT-3.5-turbo, etc.)
- **Google Gemini** (Gemini Pro, Gemini Ultra, etc.)

## Features

- **ChatGPT-like Interface**: Clean, intuitive chat interface with AI model selection
- **Local File System Access**: Open and browse local directories and repositories directly from the app
- **Chat History**: Save, load, and manage previous conversations
- **Terminal Integration**: Execute commands and interact with your system
- **Model Selection**: Switch between different AI providers and models on the fly
- **Extensible AI Workflows**: Build custom workflows with LangChain
- **Cross-Platform**: Runs on Linux, macOS, and Windows

## Architecture

### Frontend (Tauri + React)
- **Tauri**: Lightweight, secure desktop application framework with native file system access
- **React**: UI component library
- **TypeScript**: Type-safe development

### Backend (Python)
- **LangChain**: Core framework for LLM orchestration and AI workflows
- **Python**: Backend server for AI model integration

## Installation

### For End Users (Simple Installation)

Download the latest release for your platform from [GitHub Releases](https://github.com/yourusername/langchain-starter/releases):
- **macOS**: Download `.dmg` file
- **Linux**: Download `.AppImage` or `.deb` file
- **Windows**: Download `.exe` or `.msi` installer

### For Developers

#### Prerequisites
- Rust 1.70+ (for Tauri)
- Node.js 18+
- Python 3.9+
- npm or yarn

#### Setup Steps

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/langchain-starter.git
cd langchain-starter
```

2. **Set up Python backend**
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

3. **Set up Tauri frontend**
```bash
cd ../src-tauri
npm install
```

4. **Configure API Keys**
Create a `.env` file in the `backend` directory:
```env
ANTHROPIC_API_KEY=your_anthropic_key
OPENAI_API_KEY=your_openai_key
GOOGLE_API_KEY=your_google_key
```

## Usage

### Development Mode

1. **Start the Python backend**
```bash
cd backend
source venv/bin/activate
python main.py
```

2. **Start the Tauri app**
```bash
cd src-tauri
npm run tauri dev
```

### Building for Production

```bash
cd src-tauri
npm run tauri build
```

This will create platform-specific installers in `src-tauri/target/release/bundle/`

## Project Structure

```
langchain-starter/
├── src-tauri/                  # Tauri application
│   ├── src/
│   │   ├── main.rs             # Tauri main entry point
│   │   └── commands.rs         # Rust commands for file system access
│   ├── tauri.conf.json         # Tauri configuration
│   ├── src/                    # React frontend
│   │   ├── App.tsx             # Main React component
│   │   ├── components/         # React components
│   │   │   ├── Chat.tsx        # Chat interface
│   │   │   ├── Sidebar.tsx     # Model selection & history
│   │   │   ├── Terminal.tsx    # Terminal integration
│   │   │   └── FileBrowser.tsx # File system browser
│   │   └── utils/              # Utilities and API calls
│   └── package.json
├── backend/
│   ├── main.py                 # Python backend server
│   ├── requirements.txt        # Python dependencies
│   ├── .env                    # API keys (not committed)
│   ├── models/                 # AI model integrations
│   ├── chains/                 # LangChain workflows
│   └── utils/                  # Helper functions
└── README.md
```

## Development Roadmap

- [ ] ChatGPT-like interface with model selection
- [ ] Integration with Claude, OpenAI, and Gemini
- [ ] Local file system browser and directory access
- [ ] Chat history management
- [ ] Terminal integration for command execution
- [ ] Extensible LangChain workflows
- [ ] Settings panel for API key management
- [ ] GitHub Releases for easy installation

## Contributing

This is a starter template designed to be forked and customized for your needs.

## License

MIT

## API Keys

You'll need to obtain API keys from:
- [Anthropic Console](https://console.anthropic.com/)
- [OpenAI Platform](https://platform.openai.com/)
- [Google AI Studio](https://makersuite.google.com/app/apikey)