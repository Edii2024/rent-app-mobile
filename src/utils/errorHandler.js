import { Alert } from 'react-native';

/**
 * Parse API error and return user-friendly message
 */
export const parseApiError = (error) => {
  if (!error.response) {
    // Network error
    if (error.code === 'ECONNABORTED') {
      return 'Request timeout. Please check your internet connection.';
    }
    return 'Network error. Please check your internet connection.';
  }

  const status = error.response.status;
  const data = error.response.data;

  switch (status) {
    case 400:
      return data?.message || 'Invalid request. Please check your input.';
    case 401:
      return 'Session expired. Please log in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource was not found.';
    case 422:
      // Validation errors
      if (data?.errors) {
        const errorMessages = Object.values(data.errors).flat();
        return errorMessages.join('\n');
      }
      return data?.message || 'Validation failed.';
    case 429:
      return 'Too many requests. Please try again later.';
    case 500:
      return 'Server error. Please try again later.';
    case 503:
      return 'Service unavailable. Please try again later.';
    default:
      return data?.message || 'An unexpected error occurred.';
  }
};

/**
 * Show error alert
 */
export const showErrorAlert = (error, title = 'Error') => {
  const message = typeof error === 'string' ? error : parseApiError(error);
  Alert.alert(title, message, [{ text: 'OK' }]);
};

/**
 * Handle async operation with error handling
 */
export const handleAsyncError = async (
  operation,
  errorCallback,
  finallyCallback
) => {
  try {
    const result = await operation();
    return { success: true, data: result };
  } catch (error) {
    console.error('Async operation error:', error);
    const message = parseApiError(error);
    
    if (errorCallback) {
      errorCallback(message, error);
    } else {
      showErrorAlert(error);
    }
    
    return { success: false, error: message };
  } finally {
    if (finallyCallback) {
      finallyCallback();
    }
  }
};

/**
 * Log error for debugging
 */
export const logError = (error, context = '') => {
  if (__DEV__) {
    console.group(`🔴 Error: ${context}`);
    console.error('Message:', error.message || error);
    console.error('Stack:', error.stack);
    if (error.response) {
      console.error('Response:', error.response.data);
      console.error('Status:', error.response.status);
    }
    console.groupEnd();
  }
  
  // In production, you would send this to an error tracking service
  // Example: Sentry.captureException(error);
};
