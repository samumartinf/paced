#!/bin/bash
set -euo pipefail

# ── Paced Release All ─────────────────────────────────────────────────────
# Builds and releases both iOS and Android in sequence.
#
# Usage:
#   bash scripts/release-all.sh
#   bash scripts/release-all.sh --no-upload  # build only, skip upload
# ──────────────────────────────────────────────────────────────────────────

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║        Paced — Release All Platforms         ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

echo "🤖 Building Android..."
bash "$SCRIPT_DIR/android-release.sh" "$@"

echo ""
echo "📱 Building iOS..."
bash "$SCRIPT_DIR/ios-release.sh" "$@"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✨ All platforms released!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
