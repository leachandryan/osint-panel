# Development Setup Guide

This guide will help you set up the development environment for LangChain Starter.

## Prerequisites Installation

### 1. Install Rust (Required for Tauri)

#### Linux & macOS
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Follow the prompts and restart your terminal after installation.

#### Windows
Download and run [rustup-init.exe](https://win.rustup.rs/)

### 2. Install System Dependencies (Linux only)

#### Ubuntu/Debian
```bash
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
```

#### Arch Linux
```bash
sudo pacman -Syu
sudo pacman -S webkit2gtk-4.1 base-devel curl wget file openssl appmenu-gtk-module gtk3 libappindicator-gtk3 librsvg libvips
```

#### Fedora
```bash
sudo dnf check-update
sudo dnf install webkit2gtk4.1-devel openssl-devel curl wget file libappindicator-gtk3-devel librsvg2-devel
```

### 3. Verify Installation

```bash
rustc --version
cargo --version
node --version
npm --version
```

## Project Setup

1. **Clone the repository** (if you haven't already)
```bash
git clone https://github.com/yourusername/langchain-starter.git
cd langchain-starter
```

2. **Install Node dependencies**
```bash
npm install
```

3. **Run the development server**
```bash
npm run tauri dev
```

This will:
- Start the Vite development server (React frontend)
- Build and launch the Tauri app
- Enable hot-reload for React code

## Common Issues

### "Rust not found" or "cargo not found"
- Make sure you've installed Rust and restarted your terminal
- Add Rust to your PATH: `source $HOME/.cargo/env`

### "webkit2gtk not found" (Linux)
- Install the system dependencies listed above for your Linux distribution

### Port already in use
- The Vite dev server uses port 1420 by default
- Kill any process using that port or change it in `vite.config.ts`

## Building for Production

To create a production build:

```bash
npm run tauri build
```

This will create platform-specific installers in `src-tauri/target/release/bundle/`

## Next Steps

Once you have the app running:
1. The default Tauri + React template will load
2. You can start building custom components
3. Check [TODO.md](TODO.md) for the development roadmap
