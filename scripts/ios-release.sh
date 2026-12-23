#!/bin/bash
set -euo pipefail

# ── Paced iOS Release Script ──────────────────────────────────────────────
# Builds the iOS app and uploads to App Store Connect (TestFlight).
#
# Usage:
#   bash scripts/ios-release.sh              # build + upload
#   bash scripts/ios-release.sh --no-upload  # build only (test the build)
#   bash scripts/ios-release.sh --no-pull    # skip git pull
#
# Prerequisites:
#   - App Store Connect API key configured (env vars or keychain)
#   - Tauri iOS setup done once: pnpm tauri ios init
# ──────────────────────────────────────────────────────────────────────────

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
cd "$PROJECT_DIR"

# ── Flags ─────────────────────────────────────────────────────────────────
UPLOAD=true
PULL=true

for arg in "$@"; do
  case "$arg" in
    --no-upload) UPLOAD=false ;;
    --no-pull)   PULL=false ;;
    *)           echo "Unknown flag: $arg"; exit 1 ;;
  esac
done

# ── Config ────────────────────────────────────────────────────────────────
APP_NAME="paced"
TAURI_CONF="$PROJECT_DIR/src-tauri/tauri.conf.json"
INFO_PLIST="$PROJECT_DIR/src-tauri/gen/apple/paced_iOS/Info.plist"
EXPORT_OPTIONS="$PROJECT_DIR/src-tauri/gen/apple/ExportOptions.plist"
IPA_PATH="$PROJECT_DIR/src-tauri/gen/apple/build/arm64/$APP_NAME.ipa"

# App Store Connect API credentials — provide via environment:
#   export APPLE_API_KEY_ID=...      # App Store Connect → Integrations → API keys
#   export APPLE_API_ISSUER=...
: "${APPLE_API_KEY_ID:?Set APPLE_API_KEY_ID in your environment}"
: "${APPLE_API_ISSUER:?Set APPLE_API_ISSUER in your environment}"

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

# ── Environment ────────────────────────────────────────────────────────────
if [ ! -f ".env" ]; then
  echo "❌ .env file not found. Create one from .env.example with required values."
  exit 1
fi
# Export env vars for SvelteKit build
export $(grep -v '^#' .env | grep -v '^$' | xargs)

# ── Version ────────────────────────────────────────────────────────────────
VERSION=$(node -p "require('$TAURI_CONF').version")
BUILD_NUMBER=$(date +%Y%m%d%H%M)

echo ""
echo "🚀 Paced iOS Release"
echo "   Version: $VERSION"
echo "   Build:   $BUILD_NUMBER"
echo ""

# ── Fix ExportOptions.plist ───────────────────────────────────────────────
# Tauri sometimes generates with 'debugging' — we need 'app-store'
if grep -q '<string>debugging</string>' "$EXPORT_OPTIONS" 2>/dev/null; then
  echo "📝 Fixing ExportOptions.plist: debugging → app-store"
  sed -i '' 's|<string>debugging</string>|<string>app-store</string>|' "$EXPORT_OPTIONS"
fi

# ── Bump build number ─────────────────────────────────────────────────────
# Note: tauri-cli re-stamps CFBundleShortVersionString and CFBundleVersion from
# tauri.conf.json at export, so the IPA ships CFBundleVersion == version. The
# stamp below just keeps the source plist in sync for Xcode runs.
echo "📝 Bumping Info.plist CFBundleVersion to $BUILD_NUMBER"
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $BUILD_NUMBER" "$INFO_PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $VERSION" "$INFO_PLIST" 2>/dev/null || true

# ── Build ─────────────────────────────────────────────────────────────────
echo "🔨 Building iOS app..."
echo "   (this takes a few minutes — compiling Rust + SvelteKit + Xcode)"
echo ""

pnpm tauri ios build --export-method app-store-connect --ignore-version-mismatches

echo ""
echo "✅ Build complete"
echo "   IPA: $IPA_PATH"
ls -lh "$IPA_PATH"

# ── Upload ─────────────────────────────────────────────────────────────────
if $UPLOAD; then
  echo ""
  echo "📤 Uploading to App Store Connect..."

  xcrun altool --upload-app \
    --type ios \
    --file "$IPA_PATH" \
    --apiKey "$APPLE_API_KEY_ID" \
    --apiIssuer "$APPLE_API_ISSUER"

  echo ""
  echo "✅ Uploaded to App Store Connect"
  echo "   Check TestFlight in ~15-30 min for processing"
else
  echo ""
  echo "⏭️  Skipping upload (--no-upload)"
fi

# ── Tag ────────────────────────────────────────────────────────────────────
TAG="ios-v$VERSION-b$BUILD_NUMBER"
if $UPLOAD; then
  echo ""
  echo "🏷️  Tagging: $TAG"
  git tag "$TAG"
  git push --tags
  echo "✅ Tag pushed"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎉 Done! Paced iOS v$VERSION (build $BUILD_NUMBER)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
