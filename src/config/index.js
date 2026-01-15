import { Platform } from 'react-native';

// API Configuration
export const API_URL = Platform.OS === 'android' 
  ? 'http://10.40.1.47:8000' 
  : 'http://localhost:8000';

// Development mode flags
export const DEV_MODE = __DEV__;
export const DEV_MOCK_PAYMENT_REFERENCE = DEV_MODE; // Use mock references in dev

// Debug configuration
export const DEBUG_PAYMENT_URL = null;
export const DEBUG_PAYMENT_REFERENCE = null;

// Mock payment reference for development
export const MOCK_PAYMENT_REF_PREFIX = 'DEV-MOCK-';

// Generate mock payment reference
export const generateMockPaymentReference = () => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${MOCK_PAYMENT_REF_PREFIX}${timestamp}-${random}`;
};
