#!/bin/bash
set -euo pipefail

# ── Paced Android Release Script ──────────────────────────────────────────
# Builds the Android AAB (App Bundle) for Play Store submission.
#
# Usage:
#   bash scripts/android-release.sh              # build AAB
#   bash scripts/android-release.sh --no-pull    # skip git pull
#
# Prerequisites:
#   - Android Studio installed
#   - Tauri Android setup done once: pnpm tauri android init
#   - Keystore configured for signing
# ──────────────────────────────────────────────────────────────────────────

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
cd "$PROJECT_DIR"

# ── Flags ─────────────────────────────────────────────────────────────────
PULL=true

for arg in "$@"; do
  case "$arg" in
    --no-pull) PULL=false ;;
    *)         echo "Unknown flag: $arg"; exit 1 ;;
  esac
done

# ── Environment ────────────────────────────────────────────────────────────
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export NDK_HOME="$ANDROID_HOME/ndk/$(ls -1 "$ANDROID_HOME/ndk" | head -1)"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"

# Verify environment
if [ ! -d "$JAVA_HOME" ]; then
  echo "❌ JAVA_HOME not found: $JAVA_HOME"
  echo "   Is Android Studio installed?"
  exit 1
fi

if [ ! -d "$ANDROID_HOME" ]; then
  echo "❌ ANDROID_HOME not found: $ANDROID_HOME"
  exit 1
fi

# ── Config ────────────────────────────────────────────────────────────────
TAURI_CONF="$PROJECT_DIR/src-tauri/tauri.conf.json"
AAB_PATH="$PROJECT_DIR/src-tauri/gen/android/app/build/outputs/bundle/release/app-release.aab"

# ── Git pull ──────────────────────────────────────────────────────────────
if $PULL; then
  echo "📥 Pulling latest changes..."
  git pull --ff-only
fi

# ── Dependencies ───────────────────────────────────────────────────────────
if [ ! -d "node_modules" ]; then
  echo "📦 Installing dependencies (first run)..."
  pnpm install
fi

# ── .env loading ───────────────────────────────────────────────────────────
if [ ! -f ".env" ]; then
  echo "❌ .env file not found. Create one from .env.example with required values."
  exit 1
fi
export $(grep -v '^#' .env | grep -v '^$' | xargs)

# ── Version ────────────────────────────────────────────────────────────────
VERSION=$(node -p "require('$TAURI_CONF').version")
BUILD_NUMBER=$(date +%Y%m%d%H%M)

echo ""
echo "🤖 Paced Android Release"
echo "   Version: $VERSION"
echo "   Build:   $BUILD_NUMBER"
echo ""

# ── Build ─────────────────────────────────────────────────────────────────
echo "🔨 Building Android AAB..."
echo "   (this takes a few minutes)"
echo ""

pnpm tauri android build --aab --ignore-version-mismatches

echo ""
echo "✅ Build complete"

if [ -f "$AAB_PATH" ]; then
  ls -lh "$AAB_PATH"
  echo ""
  echo "📤 Upload manually through the Google Play Console (Internal testing → Bundles)"
else
  echo "⚠️  AAB not found at expected path: $AAB_PATH"
  echo "   Searching..."
  find "$PROJECT_DIR/src-tauri/gen/android" -name "*.aab" 2>/dev/null
fi

# ── Tag ────────────────────────────────────────────────────────────────────
TAG="android-v$VERSION-b$BUILD_NUMBER"
echo ""
echo "🏷️  Tagging: $TAG"
git tag "$TAG"
git push --tags
echo "✅ Tag pushed"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎉 Done! Paced Android v$VERSION (build $BUILD_NUMBER)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
