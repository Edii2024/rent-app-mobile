# Testing Notifications in React Native App

## Quick Test Guide

### 1. Start the Mobile App
```bash
cd react-native-app
npm start
```

### 2. Login as a Tenant
Use one of these test accounts:
- Email: `omar.tenant@gmail.com` (has 4 notifications)
- Email: `awa.tenant@gmail.com` (has 4 notifications)

### 3. Navigate to Notifications
- Look for the notification bell icon in the app header
- Tap to open the Notifications screen

### 4. Expected Results
You should see:
- ✅ All notifications displayed with icons
- ✅ Payment notifications showing with green checkmark icon
- ✅ Property titles and amounts displayed
- ✅ Unread count badge showing correct number
- ✅ Ability to mark as read when tapped
- ✅ Ability to delete notifications

### 5. Test Notification Features

#### View Notifications
- Should see list of notifications sorted by date
- Unread notifications highlighted with green background
- Each notification shows:
  - Icon (based on type)
  - Title (for new notifications)
  - Message
  - Property title (if applicable)
  - Amount (if applicable)
  - Timestamp (e.g., "2h ago")

#### Filter Notifications
- Tap "All" tab to see all notifications
- Tap "Unread" tab to see only unread ones

#### Mark as Read
- Tap any unread notification to mark it as read
- Green background should disappear
- Unread count badge should decrease

#### Mark All as Read
- Tap "Mark all as read" button
- All notifications should lose green background
- Unread count should become 0

#### Delete Notification
- Tap the X button on any notification
- Confirm deletion
- Notification should disappear from list

#### Pull to Refresh
- Pull down on the list to refresh
- Should fetch latest notifications from server

### 6. Create New Notification (Backend)
To test with a fresh notification, run this on the backend:

```bash
cd laravel-backend
php test-new-notification.php
```

Then refresh the notifications in the mobile app.

## Troubleshooting

### "No notifications" message
- Check if user is logged in
- Verify notifications exist for that user in database
- Check network connection (API must be accessible)

### Notifications not loading
1. Check API URL in mobile app configuration
2. Verify authentication token is valid
3. Check Laravel logs: `storage/logs/laravel.log`
4. Check React Native console for errors

### Old format notifications
- Notifications created before the fix may not show all fields
- They will still display but with limited information
- Use title/body as fallback (already implemented)
- Delete old notifications or wait for them to be replaced

## Expected Notification Types

| Type | When Created | Icon | Color |
|------|--------------|------|-------|
| `payment_processed` | After successful rent payment | check-circle | Green |
| `rent_reminder` | 7, 3, 1 day before rent due | notifications | Blue |
| `rent_overdue` | When rent is overdue | warning | Red |
| `subscription` | New subscription (admin only) | star | Orange |
| `admin_alert` | General admin alerts | info | Blue |

## API Endpoints Used

- `GET /api/notifications` - Fetch notifications
- `GET /api/notifications/unread-count` - Get unread count
- `POST /api/notifications/{id}/read` - Mark as read
- `POST /api/notifications/mark-all-read` - Mark all as read
- `DELETE /api/notifications/{id}` - Delete notification
- `POST /api/notifications/clear-read` - Clear all read notifications

## Success Criteria

✅ All notifications load without errors
✅ Notification icons display correctly based on type
✅ Messages are readable and properly formatted
✅ Mark as read functionality works
✅ Delete functionality works
✅ Unread count updates correctly
✅ Pull-to-refresh works
✅ Navigation works when tapping notifications

## Notes

- The notification system now supports both Filament admin panel format AND mobile app format
- Old notifications (before fix) will still work but may show less detail
- New notifications include all necessary fields for mobile display
- Email notifications are temporarily disabled (requires SMTP setup)
