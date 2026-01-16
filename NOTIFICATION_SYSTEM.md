# Rent Payment Notification System

## Overview
A comprehensive notification system that automatically sends rent payment reminders to tenants via email and in-app notifications. The system notifies users about upcoming rent payments (7, 3, and 1 day advance) and overdue payments.

---

## Backend Components

### 1. Database Schema

**Table: `notifications`** (Laravel's built-in notifications table)
- `id` (uuid) - Unique notification identifier
- `type` - Notification class name
- `notifiable_type` - User model type
- `notifiable_id` - User ID
- `data` - JSON notification data
- `read_at` - Timestamp when notification was read
- `created_at`, `updated_at` - Timestamps

### 2. Notification Class

**File:** `app/Notifications/RentPaymentReminder.php`

Features:
- Sends notifications via database and email
- Customizable messages based on:
  - Days until due (7, 3, 1 days advance)
  - Due today
  - Overdue payments
- Includes property details, amount, and due date
- Queued for background processing

### 3. Scheduled Command

**File:** `app/Console/Commands/CheckRentPayments.php`

**Usage:**
```bash
# Send 7-day advance reminders
php artisan rent:check-payments --days=7

# Send due-today reminders
php artisan rent:check-payments --send-today

# Send overdue reminders
php artisan rent:check-payments --send-overdue

# Combine options
php artisan rent:check-payments --days=3 --send-today --send-overdue
```

**Scheduled Times** (Africa/Banjul timezone):
- **7-day advance:** Daily at 9:00 AM
- **3-day advance:** Daily at 9:00 AM
- **1-day advance:** Daily at 9:00 AM
- **Due today:** Daily at 8:00 AM
- **Overdue:** Daily at 10:00 AM

### 4. API Endpoints

**Base URL:** `/api/notifications`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Get all notifications (paginated) |
| GET | `/unread-count` | Get count of unread notifications |
| POST | `/{id}/read` | Mark a notification as read |
| POST | `/mark-all-read` | Mark all notifications as read |
| DELETE | `/{id}` | Delete a notification |
| POST | `/clear-read` | Delete all read notifications |

**Query Parameters:**
- `page` - Page number (default: 1)
- `per_page` - Results per page (default: 20)
- `unread_only` - Show only unread (0 or 1)

**Response Example:**
```json
{
  "success": true,
  "data": [
    {
      "id": "9d3e4c5f-1234-5678-90ab-cdef12345678",
      "type": "App\\Notifications\\RentPaymentReminder",
      "notifiable_type": "App\\Models\\User",
      "notifiable_id": 1,
      "data": {
        "rent_id": 5,
        "property_id": 3,
        "property_title": "2 Bedroom Apartment",
        "property_address": "Kairaba Avenue",
        "amount": 5000,
        "due_date": "2026-01-20T00:00:00.000000Z",
        "days_until_due": 3,
        "is_overdue": false,
        "type": "rent_reminder",
        "message": "Your rent payment for 2 Bedroom Apartment is due in 3 days."
      },
      "read_at": null,
      "created_at": "2026-01-17T09:00:00.000000Z",
      "updated_at": "2026-01-17T09:00:00.000000Z"
    }
  ],
  "meta": {
    "current_page": 1,
    "last_page": 1,
    "per_page": 20,
    "total": 5,
    "unread_count": 3
  }
}
```

---

## React Native Frontend

### 1. Notification Service

**File:** `src/services/notificationService.js`

Functions:
- `getNotifications(page, unreadOnly)` - Fetch notifications
- `getUnreadCount()` - Get unread count
- `markAsRead(notificationId)` - Mark as read
- `markAllAsRead()` - Mark all as read
- `deleteNotification(notificationId)` - Delete notification
- `clearReadNotifications()` - Clear all read

### 2. Notifications Screen

**File:** `src/screens/NotificationsScreen.js`

Features:
- Display all notifications with icons and badges
- Filter between "All" and "Unread"
- Pull-to-refresh
- Mark individual/all as read
- Delete notifications
- Navigate to property details on tap
- Auto-refresh every 60 seconds
- Visual distinction for unread notifications

### 3. Notification Badge Component

**File:** `src/components/NotificationBadge.js`

Features:
- Shows unread count badge
- Auto-updates every 60 seconds
- Displays "99+" for counts over 99
- Red badge with white text

**Usage:**
```jsx
import NotificationBadge from '../components/NotificationBadge';

// In navigation or icon
<View>
  <MaterialIcons name="notifications" size={24} />
  <NotificationBadge />
</View>
```

---

## Integration Guide

### Step 1: Add to Navigation

Add NotificationsScreen to your navigation stack:

```javascript
// In RootNavigator.js or BottomTabs.js
import NotificationsScreen from '../screens/NotificationsScreen';

// Add to stack
<Stack.Screen 
  name="Notifications" 
  component={NotificationsScreen}
  options={{ title: 'Notifications' }}
/>
```

### Step 2: Add Notification Icon to Header/Tab

```javascript
import NotificationBadge from '../components/NotificationBadge';

<TouchableOpacity onPress={() => navigation.navigate('Notifications')}>
  <View style={{ position: 'relative' }}>
    <MaterialIcons name="notifications" size={24} color="#333" />
    <NotificationBadge />
  </View>
</TouchableOpacity>
```

### Step 3: Enable Laravel Scheduler

For production, add to cron:
```bash
* * * * * cd /path-to-your-project && php artisan schedule:run >> /dev/null 2>&1
```

For local development:
```bash
php artisan schedule:work
```

### Step 4: Configure Mail (Optional)

In `.env`:
```env
MAIL_MAILER=smtp
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=your-email@gmail.com
MAIL_PASSWORD=your-app-password
MAIL_ENCRYPTION=tls
MAIL_FROM_ADDRESS=noreply@rentapp.com
MAIL_FROM_NAME="Rent Management System"
```

---

## Testing

### 1. Manual Command Testing

```bash
# Test with a specific rent payment
php artisan rent:check-payments --days=7

# View output
php artisan rent:check-payments --send-today -v
```

### 2. API Testing

```bash
# Get notifications
curl -X GET http://localhost:8000/api/notifications \
  -H "Authorization: Bearer YOUR_TOKEN"

# Get unread count
curl -X GET http://localhost:8000/api/notifications/unread-count \
  -H "Authorization: Bearer YOUR_TOKEN"

# Mark as read
curl -X POST http://localhost:8000/api/notifications/{ID}/read \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### 3. React Native Testing

1. Ensure user is authenticated
2. Navigate to Notifications screen
3. Verify notifications load
4. Test mark as read functionality
5. Test delete functionality
6. Verify badge updates

---

## Notification Types

### 1. Advance Reminder (7, 3, 1 days)
- **Icon:** Blue bell (🔔)
- **Type:** `rent_reminder`
- **Message:** "Your rent payment for {property} is due in {X} days."

### 2. Due Today
- **Icon:** Blue bell (🔔)
- **Type:** `rent_reminder`
- **Message:** "Your rent payment for {property} is due today."

### 3. Overdue
- **Icon:** Red warning (⚠️)
- **Type:** `rent_overdue`
- **Message:** "Your rent payment for {property} is overdue. Please pay immediately."

---

## Troubleshooting

### Notifications not sending

1. Check if scheduler is running:
```bash
php artisan schedule:list
```

2. Run command manually:
```bash
php artisan rent:check-payments --send-today -v
```

3. Check logs:
```bash
tail -f storage/logs/laravel.log
```

### Email not sending

1. Test mail configuration:
```bash
php artisan tinker
Mail::raw('Test', function($msg) { $msg->to('test@example.com')->subject('Test'); });
```

2. Check queue is running:
```bash
php artisan queue:work
```

### Mobile app not showing notifications

1. Check API response in React Native debugger
2. Verify authentication token is valid
3. Check network requests in dev tools
4. Ensure `notificationService` is imported correctly

---

## Admin Features

### View All Notifications

Admin can query database directly:
```sql
SELECT * FROM notifications 
WHERE notifiable_type = 'App\\Models\\User'
ORDER BY created_at DESC;
```

### Send Manual Notification

```php
use App\Models\User;
use App\Models\Rent;
use App\Notifications\RentPaymentReminder;

$user = User::find(1);
$rent = Rent::find(5);
$user->notify(new RentPaymentReminder($rent, 7, false));
```

### Clear Old Notifications

```bash
# Delete read notifications older than 30 days
DELETE FROM notifications 
WHERE read_at IS NOT NULL 
AND read_at < DATE_SUB(NOW(), INTERVAL 30 DAY);
```

---

## Future Enhancements

- [ ] Push notifications via FCM/APNs
- [ ] SMS notifications via Twilio/Africa's Talking
- [ ] WhatsApp notifications via WhatsApp Business API
- [ ] Notification preferences per user
- [ ] Landlord notifications for payment received
- [ ] Custom reminder schedules per property
- [ ] Notification analytics dashboard

---

## Support

For issues or questions:
- Check Laravel logs: `storage/logs/laravel.log`
- Enable debug mode: `APP_DEBUG=true` in `.env`
- Review command output: `php artisan rent:check-payments -v`
