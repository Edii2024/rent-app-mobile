# Error Handling Guide

## Overview
The app uses a comprehensive error handling system that shows user-friendly messages in production while logging detailed technical information for developers.

## Key Features

### 1. Status Code Mapping
- **4xx Client Errors**: User input issues, authentication, permissions
- **5xx Server Errors**: Backend issues, maintenance
- **Network Errors**: Connection problems, timeouts

### 2. User-Friendly Messages
- Production users see simple, actionable messages
- No technical jargon or stack traces exposed
- Developers see full error details in console (dev mode only)

### 3. Smart Message Filtering
- Automatically filters out technical terms
- Uses predefined messages for common errors
- Shows API messages only if user-friendly

## Usage Examples

### Basic Error Parsing
```javascript
import { parseApiError, showErrorAlert } from '../utils/errorHandler';

try {
  const data = await api.get('/properties');
} catch (error) {
  // Get user-friendly message
  const message = parseApiError(error);
  console.log(message); // "Cannot connect to server. Please check your internet connection."
  
  // Show alert
  showErrorAlert(error, 'Load Failed');
}
```

### Async Operation Wrapper
```javascript
import { handleAsyncError } from '../utils/errorHandler';

const loadData = async () => {
  const result = await handleAsyncError(
    async () => await api.get('/data'),
    {
      showAlert: true,
      alertTitle: 'Load Failed',
      errorCallback: (message) => {
        setError(message);
      },
      finallyCallback: () => {
        setLoading(false);
      }
    }
  );
  
  if (result.success) {
    setData(result.data);
  }
};
```

### Custom Error Handling
```javascript
import { parseApiError, isAuthError, isNetworkError } from '../utils/errorHandler';

try {
  await api.post('/payment/process', paymentData);
} catch (error) {
  if (isAuthError(error)) {
    // Redirect to login
    navigation.navigate('Login');
  } else if (isNetworkError(error)) {
    // Show retry option
    Alert.alert('No Internet', 'Check your connection and try again');
  } else {
    // Show parsed error
    showErrorAlert(error);
  }
}
```

### Success Messages
```javascript
import { showSuccessAlert } from '../utils/errorHandler';

// After successful operation
showSuccessAlert('Payment processed successfully!');
```

## Error Messages by Status Code

### Client Errors (4xx)
- **400**: "Invalid request. Please check your information and try again."
- **401**: "Your session has expired. Please log in again."
- **402**: "Payment required. Please check your subscription status."
- **403**: "Access denied. You do not have permission for this action."
- **404**: "The information you requested could not be found."
- **422**: Shows validation errors from API

### Server Errors (5xx)
- **500**: "Server error. Our team has been notified. Please try again later."
- **502**: "Service temporarily unavailable. Please try again in a moment."
- **503**: "Service is under maintenance. Please try again shortly."

### Network Errors
- **Timeout**: "Request took too long. Please check your connection and try again."
- **No Connection**: "Cannot connect to server. Please check your internet connection."

## Helper Functions

### `getErrorTitle(statusCode)`
Returns appropriate title for error alerts based on status code.
```javascript
const title = getErrorTitle(404); // "Not Found"
```

### `isAuthError(error)`
Check if error requires re-authentication.
```javascript
if (isAuthError(error)) {
  logout();
}
```

### `isNetworkError(error)`
Check if error is network-related.
```javascript
if (isNetworkError(error)) {
  showRetryButton();
}
```

### `logError(error, context)`
Log error details (dev mode only).
```javascript
logError(error, 'Payment Processing');
```

## Best Practices

1. **Always use parseApiError()** for user-facing messages
2. **Use handleAsyncError()** for consistent error handling
3. **Check error types** (auth, network) before showing generic message
4. **Provide context** in error titles and messages
5. **Never expose technical details** to production users
6. **Log everything** in dev mode for debugging

## Development vs Production

### Development Mode (`__DEV__ = true`)
- Full error details in console
- Stack traces visible
- API responses logged
- Technical error messages allowed

### Production Mode (`__DEV__ = false`)
- Only user-friendly messages shown
- No console logging
- Technical details hidden
- Errors sent to tracking service (if configured)

## Integration with Error Tracking

To integrate with services like Sentry:

```javascript
// In errorHandler.js, uncomment and configure:
import * as Sentry from '@sentry/react-native';

export const logError = (error, context) => {
  if (!__DEV__) {
    Sentry.captureException(error, {
      tags: { context },
      extra: {
        url: error.config?.url,
        status: error.response?.status,
      }
    });
  }
};
```

## Testing Error Handling

```javascript
// Test different status codes
const testError = {
  response: {
    status: 500,
    data: { message: 'Database connection failed' }
  }
};

console.log(parseApiError(testError));
// Production: "Server error. Our team has been notified. Please try again later."
// Dev: Full technical details in console
```
