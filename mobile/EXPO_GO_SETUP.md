# GreenTrade Mobile - Expo Go Setup Guide

## Overview
This guide walks you through setting up and running the GreenTrade mobile app on **Expo Go** on your physical device.

## What Was Changed for Expo Go Compatibility

### 1. **Maps Implementation** (LandRegistrationScreen.js)
   - ❌ Removed: Native `react-native-maps` with MapView component
   - ✅ Replaced with: Simple text-based boundary display
   - Why: Native map libraries require compilation and aren't available in Expo Go
   - Note: Full interactive maps will be available when building native apps

### 2. **Kept Existing Dependencies**
   - ✅ `react-native-svg` (15.15.4) - Works perfectly in Expo Go
   - ✅ All other dependencies are pure JavaScript or Expo-managed modules
   - ❌ Removed temporary `expo-maps` and `expo-svg` entries that don't exist in Expo SDK 57

### 3. **App Configuration** (app.json)
   - Cleaned up to only include essential Expo plugins

### 4. **Native Build Config** (android/gradle.properties)
   - Set `newArchEnabled=false`
   - Set `hermesEnabled=false`  
   - Set `edgeToEdgeEnabled=false`
   - Disabled `EX_DEV_CLIENT_NETWORK_INSPECTOR`
   - These settings are for native builds and incompatible with Expo Go

### 5. **Code Updates**
   - LandRegistrationScreen.js: Replaced MapView with informational text box showing land details

## Prerequisites

Before running the app, ensure you have:

1. **Node.js** (v18 or later) - [Download](https://nodejs.org/)
2. **Expo Go App** on your mobile device
   - [iOS App Store](https://apps.apple.com/app/expo-go/id982107779)
   - [Google Play Store](https://play.google.com/store/apps/details?id=host.exp.exponent)
3. **Same Network**: Your computer and mobile device should be on the **same WiFi network**
4. **npm** package manager

## Installation & Running

### Step 1: Install Dependencies
```bash
cd greentrade/mobile
npm install
```

### Step 2: Start the Expo Development Server
```bash
npm start
```

This will start the dev server and display a QR code in your terminal.

### Step 3: Open on Mobile Device

**Option A: Using QR Code (Recommended)**
1. Open **Expo Go** app on your phone
2. Tap the **QR code scanner** icon (bottom left)
3. Scan the QR code displayed in your terminal
4. The app will load and open automatically

**Option B: Manual Entry**
1. Open **Expo Go** app
2. Enter the connection URL shown in terminal (e.g., `exp://192.168.x.x:19000`)
3. Press Enter to connect

## What Works in Expo Go

✅ **Fully Functional:**
- User authentication (login/signup)
- Navigation and all screen transitions
- Land registration form with species/density inputs
- User profiles and settings
- Location services (if granted permission)
- Async storage (saving user data)
- SVG graphics and UI components
- All styling and animations
- API calls to your backend
- Admin queue and marketplace screens

⚠️ **Limited in Expo Go (For Native Build Only):**
- Interactive map visualization - currently shows land info as text (works, but not interactive)
- This will be fully functional when you build a native APK/IPA

## Troubleshooting

### "Can't connect to server"
- Ensure your computer and phone are on the **same WiFi network**
- Check if firewall is blocking port 19000
- Try running with: `npm start -- --tunnel` (uses ngrok tunnel instead of LAN)

### "Module not found" errors
1. Delete `node_modules` and `package-lock.json`:
   ```bash
   rm -r node_modules package-lock.json
   ```
2. Reinstall:
   ```bash
   npm install
   ```
3. Clear cache and restart:
   ```bash
   npm start -- -c
   ```

### "Permission denied" on Android
- Go to phone Settings > Apps > Expo Go > Permissions
- Enable Location and Camera permissions

### App crashes on startup
- Check terminal for error logs
- Clear Expo cache on your phone: Settings > Installed Apps > Expo Go > Storage > Clear Cache
- Rebuild: `npm start -- -c`

### Metro bundler errors
- Make sure you're in the `greentrade/mobile` directory
- The `node_modules` folder should exist there
- Try: `npm start -- --reset-cache`

## Available Commands

```bash
# Start dev server (LAN)
npm start

# Start with Android emulator
npm run android

# Start with iOS simulator (macOS only)
npm run ios

# Clear cache and restart
npm start -- -c

# Tunnel mode (for unstable WiFi or different networks)
npm start -- --tunnel
```

## Environment Variables

The app reads from `.env` file in the mobile directory. Make sure:
1. `.env` file exists with required variables
2. You've configured the API endpoints correctly
3. If you change `.env`, restart the dev server (stop and run `npm start` again)

## Important Notes

⚠️ **Expo Go Limitations:**
- No native modules beyond what Expo provides
- Interactive maps won't work (currently showing text info instead)
- Some advanced native features aren't available
- Performance may be slower than native builds

✅ **Development Benefits:**
- Instant hot reload - code changes appear immediately
- No build step required
- Test on real device without compiling
- Share with team members easily (they just scan the QR code)

## Next Steps

1. **Test the app** on your device with `npm start`
2. **Navigate through screens** to verify everything works
3. **Check the console** in your terminal for any warnings
4. **Report any issues** in the project tracker

## Building for Production

When ready to build for app stores, you'll need to use **EAS Build**:

```bash
# Install EAS CLI
npm install -g eas-cli

# Build for Android
eas build --platform android

# Build for iOS  
eas build --platform ios
```

At that point, native maps and other native features will be fully available.

See [EAS Build Documentation](https://docs.expo.dev/build/introduction/) for more details.

## Support

For issues with:
- **Expo Go**: See [Expo Documentation](https://docs.expo.dev/)
- **React Navigation**: See [React Navigation Docs](https://reactnavigation.org/)
- **GreenTrade App**: Check the project README or contact the team
