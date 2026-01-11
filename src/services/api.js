import axios from 'axios';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { logError } from '../utils/errorHandler';
import { parseApiError } from '../utils/errorHandler';

// Laravel API Base URL
// Prefer EXPO_PUBLIC_API_URL if set; otherwise pick platform-safe localhost
const DEFAULT_LOCAL_URL = Platform.OS === 'android'
  ? 'http://10.226.134.201:8000/api' // Android emulator loopback
  : 'http://localhost:8000/api';

// Explicit IP override requested
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.226.134.201:8000/api' || DEFAULT_LOCAL_URL;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor - add auth token
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await SecureStore.getItemAsync('auth_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      logError(error, 'Request Interceptor');
    }
    return config;
  },
  (error) => {
    logError(error, 'Request Interceptor Error');
    return Promise.reject(error);
  }
);

// Response interceptor - handle token refresh and errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If server provided a user-facing message or validation errors, prefer that
    if (error.response) {
      try {
        const data = error.response.data;
        if (data?.message) {
          error.message = data.message;
        } else if (data?.errors) {
          error.message = Object.values(data.errors).flat().join('\n');
        }

        // Also attach a parsed user message for convenience
        error.userMessage = parseApiError(error);
      } catch (e) {
        // ignore parsing issues
      }
    }

    logError(error, 'API Response Error');

    // Handle network errors
    if (!error.response) {
      error.message = 'Network error. Please check your internet connection.';
      return Promise.reject(error);
    }

    // Handle 401 - Unauthorized
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Check if we have a token first
        const authToken = await SecureStore.getItemAsync('auth_token');
        
        // If no token exists, user is not authenticated - don't attempt refresh
        if (!authToken) {
          logError(new Error('User not authenticated'), 'Unauthenticated Request');
          return Promise.reject(new Error('User not authenticated. Please login first.'));
        }

        // Attempt to refresh token
        const refreshToken = await SecureStore.getItemAsync('refresh_token');
        
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refresh_token: refreshToken,
        });

        const { token } = response.data;
        await SecureStore.setItemAsync('auth_token', token);

        originalRequest.headers.Authorization = `Bearer ${token}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Token refresh failed, clear auth data
        logError(refreshError, 'Token Refresh Failed');
        await SecureStore.deleteItemAsync('auth_token');
        await SecureStore.deleteItemAsync('refresh_token');
        // Navigate to login would happen in the component
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
