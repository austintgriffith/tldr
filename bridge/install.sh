#!/bin/sh
# Installs the bridge as a launchd user agent (auto-starts at login, restarts if it dies).
set -e
cd "$(dirname "$0")"
mkdir -p ~/.tldr ~/Library/LaunchAgents
# USER is required — claude finds its Keychain credentials by user, and launchd doesn't set it.
# The bridge runs on the 1-year CLAUDE_TOKEN_* tokens in the harness's .clawd-harness.env first
# (no sign-in). Logins are the fallback: CLAUDE_CONFIG_DIR from the installing shell (if any),
# then logged-in dirs under ~/.clawd-accounts/* and ~/.claude.
CFG="${CLAUDE_CONFIG_DIR:-}"
echo "claude config dir pin: ${CFG:-(none, auto-discover)}"
sed "s|\$PWD|$(cd .. && pwd)|g; s|\$HOME|$HOME|g; s|\$USER|$(id -un)|g; s|\$CLAUDE_CONFIG_DIR|$CFG|g" com.clawd.tldr.plist > ~/Library/LaunchAgents/com.clawd.tldr.plist
launchctl bootout gui/$(id -u)/com.clawd.tldr 2>/dev/null || true
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.clawd.tldr.plist
sleep 1
curl -sf http://127.0.0.1:8794/health && echo && echo "bridge installed and running"
