#!/usr/bin/env bash
set -o errexit
pip install -r requirements.txt
if command -v npm >/dev/null 2>&1; then
  npm install
  npm run build
fi
