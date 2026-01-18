# Push Notification Setup Guide

Push notifications will work **even when the app is closed or in background** using Expo Push Notifications.

## 🚀 Quick Setup (3 Steps)

### 1. Install Dependencies (Already Done ✅)
```bash
npx expo install expo-notifications expo-device expo-constants
```

### 2. Add to App.js

```javascript
import { useEffect } from 'react';
import pushNotificationService from './src/services/pushNotificationService';
import { useAuthStore } from './src/store';

export default function App() {
  const { token, user } = useAuthStore();

  useEffect(() => {
    // Register for push notifications when user logs in
    if (token && user) {
      registerPushNotifications();
    }

    // Setup notification listeners
    const cleanup = pushNotificationService.setupPushNotificationListeners(
      handleNotificationReceived,
      handleNotificationTapped
    );

    return cleanup;
  }, [token, user]);

  const registerPushNotifications = async () => {
    try {
      const pushToken = await pushNotificationService.registerForPushNotificationsAsync();
      
      if (pushToken) {
        await pushNotificationService.savePushTokenToBackend(pushToken);
        console.log('✅ Push notifications enabled');
      }
    } catch (error) {
      console.error('Failed to setup push notifications:', error);
    }
  };

  const handleNotificationReceived = (notification) => {
    console.log('📬 Notification received:', notification);
    // Update badge, show in-app alert, etc.
  };

  const handleNotificationTapped = (response) => {
    const data = response.notification.request.content.data;
    
    // Navigate based on notification data
    if (data.rent_id) {
      navigation.navigate('RentDetails', { rentId: data.rent_id });
    } else if (data.payment_id) {
      navigation.navigate('PaymentHistory');
    }
  };

  return (
    // Your app components...
  );
}
```

### 3. Update app.json

Add notification icon (already configured ✅):
```json
{
  "expo": {
    "plugins": [
      [
        "expo-notifications",
        {
          "icon": "./assets/notification-icon.png"
        }
      ]
    ]
  }
}
```

## 📱 How It Works

### When Notifications Are Sent:
1. ✅ **User Registers/Logs In** → App gets Expo Push Token → Saved to backend
2. ✅ **Rent Due** → Laravel sends notification → Expo delivers to device
3. ✅ **Payment Processed** → Laravel sends notification → User receives instantly
4. ✅ **Property Posted** → Admin gets notification

### Notification Triggers (Automatic):
- 🔔 7 days before rent due (9:00 AM)
- 🔔 3 days before rent due (9:00 AM)
- 🔔 1 day before rent due (9:00 AM)
- 🔔 Rent due today (8:00 AM)
- 🔔 Rent overdue (10:00 AM daily)
- 🔔 Payment confirmation (instant)
- 🔔 Subscription renewal (instant)

## 🧪 Testing

### Test from Laravel:
```bash
php artisan tinker
>>> $user = \App\Models\User::first();
>>> $pushService = app(\App\Services\PushNotificationService::class);
>>> $pushService->sendToUser($user, 'Test Title', 'Test message body', ['test' => 'data']);
```

### Test from Mobile:
```javascript
import pushNotificationService from './src/services/pushNotificationService';

// Get current push token
const token = await pushNotificationService.registerForPushNotificationsAsync();
console.log('Push Token:', token);

// Test notification permission
const hasPermission = await Notifications.getPermissionsAsync();
console.log('Has Permission:', hasPermission.granted);
```

## ✅ What's Already Done

### Backend ✅
- ✅ Migration added (`push_token` column)
- ✅ API endpoints (`/api/user/push-token`)
- ✅ PushNotificationService created
- ✅ ExpoPushChannel created
- ✅ Notifications queue with automatic processing

### Frontend ✅
- ✅ `expo-notifications` installed
- ✅ `pushNotificationService.js` created
- ✅ Notification handlers configured

## 🔧 Configuration Files

### Created Files:
1. ✅ `src/services/pushNotificationService.js` - Push notification registration & handling
2. ✅ `app/Services/PushNotificationService.php` - Laravel push notification sender
3. ✅ `app/Channels/ExpoPushChannel.php` - Custom notification channel
4. ✅ Migration: `add_push_token_to_users_table.php`

### Modified Files:
1. ✅ `routes/api.php` - Added push token endpoints
2. ✅ `app/Http/Controllers/Api/AuthController.php` - Added save/remove token methods
3. ✅ `app/Notifications/RentPaymentReminder.php` - Added push channel

## 📊 Backend Setup Complete

Your production server is already configured:
- ✅ Queue worker running (processes push notifications)
- ✅ Scheduled tasks running (sends rent reminders)
- ✅ Database column added
- ✅ API endpoints ready

## 🎯 Next Build

Rebuild your app to include push notification changes:
```bash
cd react-native-app
eas build --platform android --profile preview
```

Push notifications will work automatically after app installation! 🎉

