# Notification System - Quick Start Guide

## ✅ What's Been Implemented

### Backend (Laravel)
1. ✅ **Notifications table** - Already exists in database
2. ✅ **RentPaymentReminder notification** - Email & database notifications
3. ✅ **CheckRentPayments command** - Scheduled rent checking
4. ✅ **NotificationController** - API endpoints for mobile app
5. ✅ **Scheduled tasks** - Auto-runs daily at specified times
6. ✅ **API routes** - All notification endpoints registered

### Frontend (React Native)
1. ✅ **notificationService.js** - API integration
2. ✅ **NotificationsScreen.js** - Full-featured notification UI
3. ✅ **NotificationBadge.js** - Unread count badge component

---

## 🚀 Quick Setup (5 Minutes)

### Step 1: Add Notifications to Navigation

**Option A: Add to Bottom Tabs**

Edit `react-native-app/src/navigation/BottomTabs.js`:

```javascript
import NotificationsScreen from '../screens/NotificationsScreen';
import NotificationBadge from '../components/NotificationBadge';

// Add to Tab.Navigator
<Tab.Screen
  name="Notifications"
  component={NotificationsScreen}
  options={{
    tabBarLabel: 'Notifications',
    tabBarIcon: ({ color, size }) => (
      <View style={{ position: 'relative' }}>
        <MaterialIcons name="notifications" size={size} color={color} />
        <NotificationBadge />
      </View>
    ),
  }}
/>
```

**Option B: Add to Profile Menu**

Edit `react-native-app/src/screens/ProfileScreen.js`:

```javascript
import NotificationBadge from '../components/NotificationBadge';

// Add menu item
<TouchableOpacity
  style={styles.menuItem}
  onPress={() => navigation.navigate('Notifications')}
>
  <View style={{ position: 'relative' }}>
    <MaterialIcons name="notifications" size={24} color="#333" />
    <NotificationBadge />
  </View>
  <Text style={styles.menuText}>Notifications</Text>
  <MaterialIcons name="chevron-right" size={24} color="#999" />
</TouchableOpacity>
```

### Step 2: Register Screen in Navigator

Edit `react-native-app/src/navigation/RootNavigator.js`:

```javascript
import NotificationsScreen from '../screens/NotificationsScreen';

// Add to Stack.Navigator (inside auth:sanctum group)
<Stack.Screen 
  name="Notifications" 
  component={NotificationsScreen}
  options={{ 
    title: 'Notifications',
    headerShown: true 
  }}
/>
```

### Step 3: Enable Laravel Scheduler

**For Production (Linux/Mac):**
```bash
crontab -e
# Add this line:
* * * * * cd /path-to-your-project/laravel-backend && php artisan schedule:run >> /dev/null 2>&1
```

**For Development (Windows/Local):**
```bash
cd laravel-backend
php artisan schedule:work
```

---

## 📱 Test the System

### Test 1: Manual Command
```bash
cd laravel-backend

# Test 7-day reminder (dry run)
php artisan rent:check-payments --days=7 -v

# Test due-today reminder
php artisan rent:check-payments --send-today -v

# Test overdue reminder
php artisan rent:check-payments --send-overdue -v
```

### Test 2: API Endpoints
```bash
# Get notifications (replace YOUR_TOKEN)
curl http://localhost:8000/api/notifications \
  -H "Authorization: Bearer YOUR_TOKEN"

# Get unread count
curl http://localhost:8000/api/notifications/unread-count \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Test 3: React Native App
1. Login to the app
2. Navigate to Notifications screen
3. Verify empty state shows
4. Trigger a notification via command
5. Pull to refresh
6. Verify notification appears

---

## 🧪 Create Test Data

Create some rent records to test notifications:

```bash
php artisan tinker
```

```php
use App\Models\{User, Property, Rent};
use Carbon\Carbon;

// Get a tenant user
$tenant = User::where('role', 'tenant')->first();

// Get a property
$property = Property::first();

// Create rent due in 7 days
Rent::create([
    'property_id' => $property->id,
    'tenant_id' => $tenant->id,
    'due_date' => Carbon::today()->addDays(7),
    'period_start' => Carbon::today(),
    'period_end' => Carbon::today()->addMonth(),
    'amount' => 5000,
    'status' => 'pending',
]);

// Create rent due today
Rent::create([
    'property_id' => $property->id,
    'tenant_id' => $tenant->id,
    'due_date' => Carbon::today(),
    'period_start' => Carbon::today(),
    'period_end' => Carbon::today()->addMonth(),
    'amount' => 3000,
    'status' => 'pending',
]);

// Create overdue rent
Rent::create([
    'property_id' => $property->id,
    'tenant_id' => $tenant->id,
    'due_date' => Carbon::today()->subDays(3),
    'period_start' => Carbon::today()->subMonth(),
    'period_end' => Carbon::today(),
    'amount' => 4000,
    'status' => 'pending',
]);

exit
```

Now run the command:
```bash
php artisan rent:check-payments --days=7 --send-today --send-overdue -v
```

---

## 📊 View Notifications

### Check Database
```sql
SELECT id, type, data, read_at, created_at 
FROM notifications 
ORDER BY created_at DESC 
LIMIT 10;
```

### Check via API (Postman/curl)
```bash
curl http://localhost:8000/api/notifications \
  -H "Authorization: Bearer YOUR_TOKEN" \
  | json_pp
```

---

## 🎯 Notification Schedule

| Time | Action | Days Before Due |
|------|--------|----------------|
| 9:00 AM | Send reminder | 7 days |
| 9:00 AM | Send reminder | 3 days |
| 9:00 AM | Send reminder | 1 day |
| 8:00 AM | Send due today | 0 days |
| 10:00 AM | Send overdue | Overdue |

All times in **Africa/Banjul** timezone.

---

## 🔧 Troubleshooting

### Notifications Not Appearing in App

1. Check API response:
```javascript
// In React Native debugger
import { notificationService } from './services/notificationService';
notificationService.getNotifications().then(console.log);
```

2. Verify token is valid:
```javascript
import { useAuthStore } from './store';
console.log(useAuthStore.getState().token);
```

### Scheduler Not Running

```bash
# Check if scheduled
php artisan schedule:list

# Run manually
php artisan schedule:run

# Start schedule worker (development)
php artisan schedule:work
```

### No Emails Sending

1. Check `.env` mail configuration
2. Test mail:
```bash
php artisan tinker
Mail::raw('Test', function($msg) { 
    $msg->to('test@example.com')->subject('Test'); 
});
```

3. Run queue worker:
```bash
php artisan queue:work
```

---

## 📈 Next Steps

1. **Configure Email** - Set up SMTP in `.env`
2. **Add Push Notifications** - Integrate FCM/APNs
3. **Customize UI** - Match your app's design
4. **Add Filters** - Filter by notification type
5. **Analytics** - Track notification open rates

---

## 📚 Full Documentation

See [NOTIFICATION_SYSTEM.md](./NOTIFICATION_SYSTEM.md) for:
- Complete API reference
- Component documentation
- Advanced features
- Admin tools
- Future enhancements

---

## ✨ Features

- ✅ Automatic rent reminders (7, 3, 1 days advance)
- ✅ Due today notifications
- ✅ Overdue payment alerts
- ✅ Email + in-app notifications
- ✅ Mark as read/unread
- ✅ Delete notifications
- ✅ Unread badge counter
- ✅ Pull-to-refresh
- ✅ Auto-refresh (60s)
- ✅ Filter unread/all
- ✅ Navigate to property details
- ✅ Scheduled daily checks

---

## 🎉 You're All Set!

The notification system is ready to use. Just add it to your navigation and enable the scheduler.

For questions, see the full documentation or check the code comments.
