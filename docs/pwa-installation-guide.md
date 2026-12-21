# PWA Installation Guide

This document outlines the PWA installation strategies implemented in Paced, including user guidance and automatic prompting options.

## Overview

Paced is a Progressive Web App (PWA) that can be installed on various platforms including Android, iOS, macOS, and Windows. This guide covers the implementation of installation prompts and user guidance.

## Installation Page

### Location: `/app/install`

A comprehensive installation guide page that provides platform-specific instructions for installing the PWA.

### Features:

- **Platform Detection**: Automatically detects user's platform and shows relevant instructions
- **Step-by-step Instructions**: Clear, numbered steps for each platform
- **Visual Icons**: Platform-specific icons for better UX
- **Install Button**: Direct install button when the PWA is installable
- **Benefits Section**: Explains why users should install the PWA
- **Troubleshooting**: Common issues and solutions

### Platform Support:

#### Android

1. Open Chrome or Edge
2. Tap the menu button (⋮)
3. Select "Install app" or "Add to Home screen"
4. Confirm installation

#### iOS (iPhone & iPad)

1. Open Safari
2. Tap the Share button (↗)
3. Select "Add to Home Screen"
4. Customize and add

#### macOS

1. Open Safari or Chrome
2. Look for install prompt (+ in address bar)
3. Click install
4. Launch from Applications

#### Windows

1. Open Edge or Chrome
2. Look for install button
3. Click install
4. Launch from Start Menu

## Installation Prompting Strategies

### 1. Automatic Install Button

**Component**: `InstallPWAButton.svelte`
**Location**: Navigation bar (visible when installable)

**Features**:

- Only shows when PWA is installable
- Platform-specific icons
- Automatic state management
- Non-intrusive placement

### 2. Banner Prompt

**Component**: `PWAInstallPrompt.svelte` (variant: 'banner')
**Use Case**: Bottom banner for mobile devices

**Features**:

- Appears after 5 seconds (configurable)
- Dismissible
- Platform-specific messaging
- Compact design

### 3. Modal Prompt

**Component**: `PWAInstallPrompt.svelte` (variant: 'modal')
**Use Case**: Desktop applications

**Features**:

- Full-screen overlay
- Detailed benefits explanation
- Platform detection
- Call-to-action focused

### 4. Toast Notification

**Component**: `PWAInstallPrompt.svelte` (variant: 'toast')
**Use Case**: Subtle desktop notification

**Features**:

- Non-intrusive positioning
- Quick action buttons
- Minimal design

## Technical Implementation

### PWA Install Utility

**File**: `src/lib/utils/pwa-install.ts`

**Key Functions**:

- `initPWAInstall()`: Initialize PWA detection
- `installPWA()`: Trigger installation
- `getInstallState()`: Get current state
- `shouldShowInstallPrompt()`: Determine if prompt should show
- `getInstallMessage()`: Platform-specific messaging

### State Management

The PWA install state is managed globally and includes:

- `isInstallable`: Whether the PWA can be installed
- `isInstalled`: Whether the PWA is already installed
- `platform`: Detected platform (android, ios, macos, windows, unknown)

### Event Handling

**beforeinstallprompt**: Captured and stored for later use
**appinstalled**: Updates state when installation completes

## Best Practices

### 1. Timing

- Don't show prompts immediately on page load
- Wait for user interaction first
- Use delays (5+ seconds) for automatic prompts

### 2. Frequency

- Respect user dismissals
- Store dismissal state in localStorage
- Don't show repeatedly on the same session

### 3. Platform Awareness

- Use platform-specific messaging
- Show relevant icons
- Adapt UI for mobile vs desktop

### 4. User Experience

- Make prompts dismissible
- Provide clear benefits
- Don't be overly aggressive

## Implementation Examples

### Basic Install Button

```svelte
<InstallPWAButton />
```

### Custom Banner

```svelte
<PWAInstallPrompt variant="banner" showOnDelay={10000} dismissible={true} />
```

### Modal Prompt

```svelte
<PWAInstallPrompt variant="modal" showOnDelay={3000} dismissible={true} />
```

## Browser Support

### Full PWA Support

- Chrome (Android, Desktop)
- Edge (Windows, Android)
- Safari (iOS, macOS)

### Limited Support

- Firefox (manual installation)
- Samsung Internet (Android)

### No Support

- Internet Explorer
- Older browsers

## Testing

### Development Testing

1. Use Chrome DevTools Application tab
2. Test "beforeinstallprompt" event
3. Verify manifest.json loading
4. Check service worker registration

### Production Testing

1. Test on actual devices
2. Verify installation flow
3. Check offline functionality
4. Test app updates

## Troubleshooting

### Common Issues

**Install button not showing**:

- Check if PWA criteria are met
- Verify manifest.json is valid
- Ensure service worker is registered
- Check browser support

**Installation fails**:

- Verify HTTPS is enabled
- Check manifest.json syntax
- Ensure icons are accessible
- Test on supported browser

**Platform detection issues**:

- Check user agent parsing
- Verify platform-specific logic
- Test on actual devices

## Future Enhancements

### Planned Features

1. **Smart Timing**: Show prompts based on user behavior
2. **A/B Testing**: Test different prompt strategies
3. **Analytics**: Track installation success rates
4. **Customization**: Allow users to customize prompt preferences

### Advanced Strategies

1. **Contextual Prompts**: Show prompts at relevant moments
2. **Progressive Disclosure**: Gradually introduce PWA benefits
3. **Social Proof**: Show installation statistics
4. **Feature Highlighting**: Emphasize PWA-specific features

## Resources

- [PWA Installation Guide](https://web.dev/learn/pwa/installation)
- [Before Install Prompt](https://web.dev/beforeinstallprompt/)
- [Manifest Documentation](https://developer.mozilla.org/en-US/docs/Web/Manifest)
- [Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
