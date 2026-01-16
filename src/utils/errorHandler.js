import { Alert } from 'react-native';

// User-friendly error messages based on status codes
const ERROR_MESSAGES = {
  // Client Errors (4xx)
  400: 'Invalid request. Please check your information and try again.',
  401: 'Your session has expired. Please log in again.',
  402: 'Payment required. Please check your subscription status.',
  403: 'Access denied. You do not have permission for this action.',
  404: 'The information you requested could not be found.',
  405: 'This action is not allowed.',
  408: 'Request timeout. Please try again.',
  409: 'This action conflicts with existing data.',
  422: 'Please check your input and try again.',
  429: 'Too many requests. Please wait a moment and try again.',
  
  // Server Errors (5xx)
  500: 'Server error. Our team has been notified. Please try again later.',
  502: 'Service temporarily unavailable. Please try again in a moment.',
  503: 'Service is under maintenance. Please try again shortly.',
  504: 'Request timeout. Please check your connection and try again.',
  
  // Network Errors
  NETWORK_ERROR: 'Cannot connect to server. Please check your internet connection.',
  TIMEOUT_ERROR: 'Request took too long. Please check your connection and try again.',
  UNKNOWN_ERROR: 'Something went wrong. Please try again.',
};

/**
 * Parse API error and return user-friendly message
 * @param {Error} error - The error object
 * @param {boolean} detailed - Whether to show detailed technical errors (dev mode)
 * @returns {string} User-friendly error message
 */
export const parseApiError = (error, detailed = __DEV__) => {
  // Log full error details for developers
  if (__DEV__) {
    console.error('🔴 API Error Details:', {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status,
      url: error.config?.url,
    });
  }

  // Handle network errors (no response from server)
  if (!error.response) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return ERROR_MESSAGES.TIMEOUT_ERROR;
    }
    if (error.message === 'Network Error' || error.code === 'ERR_NETWORK') {
      return ERROR_MESSAGES.NETWORK_ERROR;
    }
    // Generic network error
    return detailed ? error.message : ERROR_MESSAGES.NETWORK_ERROR;
  }

  const status = error.response.status;
  const data = error.response.data;

  // Special handling for validation errors (422)
  if (status === 422 && data?.errors) {
    const errorMessages = Object.values(data.errors).flat();
    return errorMessages.join('\n');
  }

  // Return API message if available and user-friendly, otherwise use predefined message
  const apiMessage = data?.message || data?.error;
  const predefinedMessage = ERROR_MESSAGES[status];

  // In production, prefer predefined messages over technical API messages
  if (!detailed && predefinedMessage) {
    // Only show API message if it's user-friendly (no technical terms)
    if (apiMessage && !containsTechnicalTerms(apiMessage)) {
      return apiMessage;
    }
    return predefinedMessage;
  }

  // In dev mode or if no predefined message, show API message or fallback
  return apiMessage || predefinedMessage || ERROR_MESSAGES.UNKNOWN_ERROR;
};

/**
 * Check if message contains technical terms that shouldn't be shown to users
 * @param {string} message - The message to check
 * @returns {boolean}
 */
const containsTechnicalTerms = (message) => {
  const technicalTerms = [
    'exception', 'stack trace', 'null pointer', 'undefined',
    'syntax error', 'fatal error', 'segmentation fault',
    'database', 'query', 'sql', 'constraint', 'foreign key',
    'class', 'method', 'function', 'variable', 'array',
  ];
  
  const lowerMessage = message.toLowerCase();
  return technicalTerms.some(term => lowerMessage.includes(term));
};

/**
 * Show error alert with user-friendly message
 * @param {Error|string} error - Error object or message string
 * @param {string} title - Alert title
 */
export const showErrorAlert = (error, title = 'Oops!') => {
  const message = typeof error === 'string' ? error : parseApiError(error);
  Alert.alert(title, message, [{ text: 'OK' }]);
};

/**
 * Show success alert
 * @param {string} message - Success message
 * @param {string} title - Alert title
 */
export const showSuccessAlert = (message, title = 'Success') => {
  Alert.alert(title, message, [{ text: 'OK' }]);
};

/**
 * Handle async operation with comprehensive error handling
 * @param {Function} operation - Async operation to execute
 * @param {Function} errorCallback - Optional error callback
 * @param {Function} finallyCallback - Optional finally callback
 * @param {boolean} showAlert - Whether to show error alert (default: false)
 * @returns {Object} Result object with success flag and data/error
 */
export const handleAsyncError = async (
  operation,
  { 
    errorCallback = null,
    finallyCallback = null,
    showAlert = false,
    alertTitle = 'Error',
  } = {}
) => {
  try {
    const result = await operation();
    return { success: true, data: result, error: null };
  } catch (error) {
    logError(error, 'Async Operation');
    const message = parseApiError(error);
    
    if (showAlert) {
      showErrorAlert(error, alertTitle);
    }
    
    if (errorCallback) {
      errorCallback(message, error);
    }
    
    return { success: false, data: null, error: message, rawError: error };
  } finally {
    if (finallyCallback) {
      finallyCallback();
    }
  }
};

/**
 * Get user-friendly error title based on status code
 * @param {number} statusCode - HTTP status code
 * @returns {string} Error title
 */
export const getErrorTitle = (statusCode) => {
  if (statusCode >= 500) return 'Server Error';
  if (statusCode === 429) return 'Too Many Requests';
  if (statusCode === 404) return 'Not Found';
  if (statusCode === 403) return 'Access Denied';
  if (statusCode === 401) return 'Session Expired';
  if (statusCode === 400) return 'Invalid Request';
  return 'Error';
};

/**
 * Log error for debugging (only in development)
 * @param {Error} error - Error object
 * @param {string} context - Context description
 */
export const logError = (error, context = 'Unknown') => {
  // Only log in development mode
  if (!__DEV__) {
    // In production, send to error tracking service
    // Example: Sentry.captureException(error, { tags: { context } });
    return;
  }

  console.group(`🔴 Error [${context}]`);
  console.error('Message:', error.message || error);
  
  if (error.response) {
    console.error('Status:', error.response.status);
    console.error('URL:', error.config?.url);
    console.error('Method:', error.config?.method?.toUpperCase());
    console.error('Response Data:', error.response.data);
  }
  
  if (error.stack) {
    console.error('Stack Trace:', error.stack);
  }
  
  console.groupEnd();
};

/**
 * Check if error requires authentication
 * @param {Error} error - Error object
 * @returns {boolean}
 */
export const isAuthError = (error) => {
  return error.response?.status === 401 || 
         error.response?.data?.requires_auth === true;
};

/**
 * Check if error is a network error
 * @param {Error} error - Error object
 * @returns {boolean}
 */
export const isNetworkError = (error) => {
  return !error.response && 
         (error.message === 'Network Error' || 
          error.code === 'ERR_NETWORK' ||
          error.code === 'ECONNABORTED');
};
