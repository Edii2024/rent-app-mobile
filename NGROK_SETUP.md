# Using ngrok for Local API Testing

## Why ngrok?

Your current setup uses `http://10.40.1.136:8000` which only works on your local network.

**Problems with local IP:**
- ❌ Friends can't access it from different networks
- ❌ Won't work on mobile data
- ❌ Only works on same WiFi

**ngrok solves this:**
- ✅ Creates public HTTPS URL
- ✅ Works from anywhere in the world
- ✅ Free tier available
- ✅ Perfect for testing

---

## Setup ngrok (5 minutes)

### Step 1: Install ngrok

**Download:**
Visit https://ngrok.com/download

Or install via Chocolatey (Windows):
```bash
choco install ngrok
```

### Step 2: Sign Up (Free)

1. Go to https://ngrok.com/signup
2. Create free account
3. Copy your auth token

### Step 3: Authenticate

```bash
ngrok config add-authtoken YOUR_AUTH_TOKEN
```

Replace `YOUR_AUTH_TOKEN` with token from dashboard.

### Step 4: Start Laravel Server

```bash
cd c:\workspace\rent-management-system\laravel-backend
php artisan serve --host=0.0.0.0 --port=8000
```

### Step 5: Start ngrok Tunnel

Open a **new terminal** and run:

```bash
ngrok http 8000
```

You'll see output like:
```
Session Status                online
Account                       Your Name (Plan: Free)
Version                       3.x.x
Region                        United States (us)
Forwarding                    https://abc123.ngrok-free.app -> http://localhost:8000
```

**Copy the HTTPS URL:** `https://abc123.ngrok-free.app`

---

## Update React Native App

### Option 1: Quick Test (Environment Variable)

Before building, update your config:

**File: `src/config/index.js`**

```javascript
import { Platform } from 'react-native';

// Use ngrok URL for testing
export const API_URL = __DEV__
  ? 'https://abc123.ngrok-free.app' // Your ngrok URL
  : 'https://your-production-api.com';
```

### Option 2: Dynamic Configuration

**File: `src/config/index.js`**

```javascript
import { Platform } from 'react-native';

// ngrok URL for testing (update this when ngrok restarts)
const NGROK_URL = 'https://abc123.ngrok-free.app';

// Local development
const LOCAL_URL = Platform.OS === 'android' 
  ? 'http://10.40.1.136:8000' 
  : 'http://localhost:8000';

// Choose which to use
export const API_URL = NGROK_URL; // Use ngrok for builds
// export const API_URL = LOCAL_URL; // Use local for dev
```

### Option 3: Environment-Based

**File: `eas.json`**

```json
{
  "build": {
    "preview": {
      "env": {
        "EXPO_PUBLIC_API_URL": "https://abc123.ngrok-free.app"
      }
    }
  }
}
```

**File: `src/config/index.js`**

```javascript
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';
```

---

## Update API Configuration Now

Let me update your config to use ngrok:

**Current config location:**
- `src/config/index.js`
- `src/services/api.js`

**What you need to do:**

1. Start ngrok: `ngrok http 8000`
2. Copy your ngrok URL (e.g., `https://abc123.ngrok-free.app`)
3. Update config files with ngrok URL
4. Build APK with `eas build --platform android --profile preview`
5. Share APK with friends - it will work anywhere!

---

## Important: CORS Configuration

Laravel needs to allow requests from ngrok URL.

**File: `laravel-backend/config/cors.php`**

```php
return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => ['*'], // Allow all for testing
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => true,
];
```

---

## Verify ngrok is Working

Test your API through ngrok:

```bash
# Test from any computer/phone
curl https://abc123.ngrok-free.app/api/properties

# Or open in browser
https://abc123.ngrok-free.app/api/properties
```

You should see your API response!

---

## Complete Workflow

### Terminal 1: Laravel Server
```bash
cd c:\workspace\rent-management-system\laravel-backend
php artisan serve --host=0.0.0.0
```

### Terminal 2: ngrok Tunnel
```bash
ngrok http 8000
```

### Terminal 3: Build APK
```bash
cd c:\workspace\rent-management-system\react-native-app

# Update config with ngrok URL first!
# Then build:
eas build --platform android --profile preview
```

---

## ngrok Free Plan Limits

✅ **Included:**
- 1 online ngrok process
- 4 tunnels/ngrok process
- 40 connections/minute
- HTTPS encryption

⚠️ **Limitations:**
- URL changes when you restart ngrok
- Session timeout after 2 hours (must restart)
- Random subdomain (e.g., abc123.ngrok-free.app)

💡 **Solution for changing URLs:**

Use ngrok paid plan ($8/month) for:
- Fixed subdomain (e.g., myapp.ngrok.io)
- No timeout
- More connections

Or use a free alternative:
- **LocalTunnel:** `npm install -g localtunnel`
- **serveo.net:** `ssh -R 80:localhost:8000 serveo.net`

---

## Quick Start Commands

```bash
# 1. Install ngrok
choco install ngrok
# or download from https://ngrok.com/download

# 2. Authenticate
ngrok config add-authtoken YOUR_TOKEN

# 3. Start Laravel
cd laravel-backend
php artisan serve --host=0.0.0.0

# 4. Start ngrok (new terminal)
ngrok http 8000

# 5. Copy HTTPS URL and update config
# Edit: react-native-app/src/config/index.js

# 6. Build APK
cd react-native-app
eas build --platform android --profile preview
```

---

## Troubleshooting

### Issue: "ERR_NGROK_108"
**Solution:** Restart ngrok, get new URL, update config

### Issue: API returns 403
**Solution:** Update Laravel CORS to allow all origins

### Issue: "Connection refused"
**Solution:** Make sure Laravel is running on 0.0.0.0 not 127.0.0.1

### Issue: Slow response
**Solution:** ngrok free tier routes through US servers - normal for free plan

---

## Better Alternative for Production

For final production builds, deploy your Laravel backend to:

1. **DigitalOcean** ($5/month)
2. **AWS Lightsail** ($3.50/month)
3. **Heroku** (Free tier available)
4. **Railway.app** (Free tier available)

Then update your config:

```javascript
export const API_URL = __DEV__
  ? 'https://abc123.ngrok-free.app' // ngrok for testing
  : 'https://api.yourapp.com'; // Production server
```

---

## Ready to Use ngrok?

Run these commands now:

```bash
# Start Laravel server
php artisan serve --host=0.0.0.0

# In new terminal, start ngrok
ngrok http 8000

# Copy the HTTPS URL
# Update src/config/index.js with ngrok URL
# Build APK!
```

Your friends will be able to test the app from anywhere! 🌍
