#!/bin/zsh
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "Install Node.js 20 or later from nodejs.org on this computer first."
  read "?Press Return to close."
  exit 1
fi
node host.mjs --open || read "?Press Return to close."
