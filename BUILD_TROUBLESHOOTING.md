# Build Troubleshooting Guide

## ❌ Your Build Failed - Here's How to Fix It

### Step 1: View Detailed Error Logs

Open this URL in your browser:
```
https://expo.dev/accounts/ediimanneh/projects/rent-management-app/builds/a1d26f7b-0b7e-4b22-91d7-5010b7edba90
```

Look for the **"Install dependencies"** phase and check the specific error.

### Step 2: Common Build Errors & Solutions

#### Error: "ERESOLVE unable to resolve dependency tree"

**Solution:**
```bash
# Delete node_modules and package-lock.json
rm -rf node_modules package-lock.json

# Clean install
npm install --legacy-peer-deps

# Try building again
eas build --platform android --profile preview
```

#### Error: "Node version mismatch"

**Solution:** Add to your `eas.json`:
```json
{
  "build": {
    "preview": {
      "node": "20.x.x"
    }
  }
}
```

#### Error: "Expo SDK version mismatch"

**Solution:**
```bash
# Update all Expo packages
npx expo install --fix

# Try building again
eas build --platform android --profile preview
```

#### Error: "Timeout during npm install"

**Solution:** The EAS server might be slow. Try:
```bash
# Build with longer timeout
eas build --platform android --profile preview --non-interactive
```

Or wait a few minutes and try again.

### Step 3: Check Package.json Issues

Current potential issues:

1. **React Native version (0.81.5)** might be too old for React 19.1.0
2. **Gluestack UI** might have peer dependency conflicts

**Quick Fix:**
```bash
# Check for peer dependency issues
npm install --dry-run --legacy-peer-deps
```

### Step 4: Simplify Build (Remove Optional Dependencies)

If all else fails, temporarily remove non-essential dependencies:

**Edit package.json** - Comment out or remove:
- `@gluestack-ui/themed` (UI library)
- `react-native-maps` (if not critical)
- `react-native-worklets` (if not used)

Then try building again.

### Step 5: Alternative - Development Build

Instead of a production APK, try a development build:

```bash
eas build --platform android --profile development
```

This is faster and might work if production build fails.

### Step 6: Local Build (Last Resort)

If EAS keeps failing, build locally:

```bash
# 1. Prebuild native projects
npx expo prebuild --platform android

# 2. Navigate to android folder
cd android

# 3. Build APK
./gradlew assembleRelease

# 4. Find APK at:
# android/app/build/outputs/apk/release/app-release.apk
```

### Step 7: Get Community Help

If nothing works:

1. **Check Expo Status:** https://status.expo.dev/
2. **Expo Forums:** https://forums.expo.dev/
3. **Discord:** https://chat.expo.dev/

---

## ✅ What We Already Fixed

1. ✅ Added `appVersionSource` to eas.json
2. ✅ Removed duplicate Android permissions
3. ✅ Added `.npmrc` for better dependency resolution
4. ✅ Added explicit gradle command

## 🔍 Investigate Your Specific Error

**To see exactly what went wrong:**

1. Open: https://expo.dev/accounts/ediimanneh/projects/rent-management-app/builds
2. Click on the failed build
3. Expand "Install dependencies" section
4. Look for red error messages
5. Copy the error and search for solution

## 📊 Build Logs Analysis

Common error patterns:

| Error Message | Cause | Solution |
|---------------|-------|----------|
| `ERESOLVE` | Dependency conflict | Add `--legacy-peer-deps` |
| `ENOTFOUND` | Network issue | Retry build |
| `prebuild` error | Native config issue | Check app.json plugins |
| `gradle` error | Android build issue | Check Android config |

## 🎯 Next Steps

**Option 1: Retry with Fixed Config**
```bash
eas build --platform android --profile preview
```

**Option 2: Check Logs First**
1. Visit: https://expo.dev/accounts/ediimanneh/projects/rent-management-app
2. Find your build
3. Read the error
4. Apply specific fix from this guide

**Option 3: Use Development Build**
```bash
# Faster, less strict
eas build --platform android --profile development
```

**Option 4: Build Locally**
```bash
npx expo prebuild --platform android
cd android
./gradlew assembleDebug
```

## 💡 Pro Tips

1. **Always check build logs** - They tell you exactly what failed
2. **Try again** - Sometimes EAS servers are just slow
3. **Simplify first** - Remove optional dependencies
4. **Test locally** - Use `npx expo run:android` before building
5. **Ask for help** - Expo community is very responsive

---

**Ready?** Choose one of the options above and let's get your APK built! 🚀
