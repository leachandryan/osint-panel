#!/bin/bash

# Installation script for Tauri dependencies on Ubuntu/Debian
# Run this with: bash install-deps.sh

echo "Installing Tauri dependencies for Ubuntu/Debian..."
echo "You may be prompted for your sudo password."

sudo apt update

sudo apt install -y \
  libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev

echo ""
echo "Installation complete!"
echo "You can now run: npm run tauri dev"
