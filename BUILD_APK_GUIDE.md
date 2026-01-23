# Building APK for Testing - Step by Step Guide

## Prerequisites

Before you start, make sure you have:
- ✅ Expo CLI installed globally
- ✅ An Expo account (free)
- ✅ EAS CLI installed
- ✅ Git repository initialized

## Step 1: Install EAS CLI

```bash
npm install -g eas-cli
```

## Step 2: Login to Expo

```bash
eas login
```

Enter your Expo account credentials. If you don't have an account, create one at https://expo.dev

## Step 3: Configure EAS Build

Initialize EAS in your project:

```bash
cd c:\workspace\rent-management-system\react-native-app
eas build:configure
```

This will create an `eas.json` file with build configurations.

## Step 4: Update eas.json for APK Build

Edit the `eas.json` file to include a preview build profile for APK:

```json
{
  "cli": {
    "version": ">= 5.2.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "android": {
        "buildType": "app-bundle"
      }
    }
  },
  "submit": {
    "production": {}
  }
}
```

## Step 5: Update app.json Configuration

Make sure your `app.json` has proper configuration:

```json
{
  "expo": {
    "name": "Rent Management",
    "slug": "rent-management-app",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "light",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#ffffff"
    },
    "android": {
      "package": "com.edii2024.rentmanagement",
      "versionCode": 1,
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#ffffff"
      }
    },
    "plugins": [
      "expo-secure-store"
    ]
  }
}
```

## Step 6: Build the APK

Run the build command:

```bash
eas build --platform android --profile preview
```

### What happens during build:

1. **Upload your code** to Expo servers
2. **Install dependencies** on cloud build server
3. **Compile Android APK** 
4. **Generate downloadable link**

This process takes **10-20 minutes** on the free plan.

### Build Output:

```
✔ Build finished
🎉 Build successful!

Build details: https://expo.dev/accounts/[your-account]/projects/rent-management-app/builds/[build-id]
APK: https://expo.dev/artifacts/eas/[artifact-id].apk
```

## Step 7: Download the APK

Once the build completes:

1. **Open the build URL** in your browser
2. **Click "Download"** to get the APK file
3. The file will be named something like: `build-1234567890.apk`

## Step 8: Share with Friends

### Method 1: Direct File Sharing

1. Upload APK to Google Drive / Dropbox / OneDrive
2. Share the link with friends
3. Friends download the APK to their Android device

### Method 2: QR Code (Easiest!)

After build completes, EAS provides a QR code:

1. Open the build page on https://expo.dev
2. Show friends the QR code
3. They scan with their phone camera
4. Direct download link opens

### Method 3: Internal Distribution

```bash
# Generate shareable URL
eas build:list
```

Copy the build URL and share it.

## Step 9: Installing on Android Devices

Friends need to:

1. **Enable "Install from Unknown Sources"**
   - Go to Settings → Security
   - Enable "Unknown Sources" or "Install Unknown Apps"
   - Allow installation from Chrome/Files app

2. **Download the APK**
   - Open the shared link
   - Download the APK file

3. **Install**
   - Open the downloaded APK
   - Click "Install"
   - Click "Open" to launch

## Quick Commands Reference

```bash
# Check build status
eas build:list

# View specific build
eas build:view [build-id]

# Cancel a build
eas build:cancel

# Build for testing (APK)
eas build --platform android --profile preview

# Build for production (AAB)
eas build --platform android --profile production
```

## Troubleshooting Common Issues

### Issue: "Not logged in"
```bash
eas login
```

### Issue: "No Expo account found"
Create account at: https://expo.dev

### Issue: Build fails due to missing credentials
```bash
eas credentials
# Follow prompts to configure Android keystore
```

### Issue: "buildType is not supported"
Make sure your `eas.json` has:
```json
"preview": {
  "android": {
    "buildType": "apk"
  }
}
```

### Issue: Build takes too long
- Free tier: 10-20 minutes
- Paid tier: 5-10 minutes
- Be patient on first build (downloads dependencies)

## Alternative: Local Build (Faster for Testing)

If you want to build locally without waiting:

### Step 1: Install Android Studio
Download from: https://developer.android.com/studio

### Step 2: Configure Environment
```bash
# Add to PATH
ANDROID_HOME=C:\Users\YourUsername\AppData\Local\Android\Sdk
```

### Step 3: Build Locally
```bash
# Generate native Android project
npx expo prebuild --platform android

# Build APK
cd android
./gradlew assembleRelease

# APK location:
# android/app/build/outputs/apk/release/app-release.apk
```

## Testing Checklist

Before sharing with friends, test:

- ✅ App launches successfully
- ✅ Login/Register works
- ✅ API connectivity (check IP in config)
- ✅ Payment features work
- ✅ Ratings can be submitted
- ✅ Notifications work
- ✅ Images load properly
- ✅ Navigation works smoothly

## Update Configuration for Production

Before building, update:

### 1. API URL ([src/config/index.js](src/config/index.js))

```javascript
export const API_URL = __DEV__
  ? Platform.OS === 'android' 
    ? 'http://10.40.1.136:8000' 
    : 'http://localhost:8000'
  : 'https://your-production-api.com'; // Production API URL
```

### 2. Version Numbers ([app.json](app.json))

```json
{
  "expo": {
    "version": "1.0.0",
    "android": {
      "versionCode": 1
    }
  }
}
```

Increment `versionCode` for each new build.

## Cost Information

### Expo Free Plan
- ✅ 30 builds per month
- ✅ Standard build server
- ✅ Unlimited downloads
- ⏱️ Slower build queue

### Expo Production Plan ($29/month)
- ✅ Unlimited builds
- ✅ Faster build servers
- ✅ Priority queue
- ✅ Custom domains

## Best Practices

1. **Version Control**
   - Commit all changes before building
   - Tag releases: `git tag v1.0.0`

2. **Testing**
   - Test on multiple devices
   - Different Android versions
   - Different screen sizes

3. **API Configuration**
   - Use production API URL
   - Test payment gateway
   - Verify all endpoints work

4. **Build Notes**
   - Add release notes in build description
   - Document known issues
   - Include testing instructions

## Complete Build Workflow

```bash
# 1. Update version
# Edit app.json -> version: "1.0.1", versionCode: 2

# 2. Commit changes
git add .
git commit -m "Release v1.0.1"
git tag v1.0.1

# 3. Build APK
eas build --platform android --profile preview

# 4. Wait for build (10-20 min)
# Check status: eas build:list

# 5. Download APK
# Open build URL and click Download

# 6. Share with friends
# Upload to Google Drive / Send link

# 7. Collect feedback
# Create issues for bugs found
```

## Next Steps After Testing

Once friends test and provide feedback:

1. **Fix bugs** reported during testing
2. **Update version** numbers
3. **Build again** with fixes
4. **Repeat** until stable
5. **Prepare for Play Store** (use production profile)

## Play Store Release (Future)

When ready for public release:

```bash
# Build AAB (Android App Bundle) for Play Store
eas build --platform android --profile production

# Submit to Play Store
eas submit --platform android
```

## Summary - Quick Start

For impatient developers, here's the fastest path:

```bash
cd c:\workspace\rent-management-system\react-native-app

# 1. Install EAS CLI
npm install -g eas-cli

# 2. Login
eas login

# 3. Configure
eas build:configure

# 4. Build APK
eas build --platform android --profile preview

# 5. Wait 15 minutes ☕

# 6. Download from provided URL

# 7. Share APK with friends 🎉
```

## Support & Resources

- **Expo Docs:** https://docs.expo.dev/build/introduction/
- **EAS Build:** https://docs.expo.dev/build/setup/
- **Community:** https://forums.expo.dev/
- **Status:** https://status.expo.dev/

---

**Ready to build?** Run the commands above and your APK will be ready in 15-20 minutes! 🚀
