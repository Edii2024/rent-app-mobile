import axios from 'axios';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { logError, parseApiError } from '../utils/errorHandler';
import { navigate, isReadyRef } from '../navigation/NavigationService';

// Laravel API Base URL
const DEFAULT_LOCAL_URL = Platform.OS === 'android'
  ? 'http://10.40.1.136:8000/api'
  : 'http://localhost:8000/api';

const HOST = process.env.EXPO_PUBLIC_HOST || '10.40.1.136';
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || `http://${HOST}:8000/api`;

// Log the API base URL on startup
console.log('🌐 API Base URL:', API_BASE_URL);
console.log('📱 Platform:', Platform.OS);

// Client authentication secret for API security
const CLIENT_SECRET = process.env.EXPO_PUBLIC_CLIENT_SECRET || 'suu-link-mobile-client-v1';

const defaultConfig = {
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    // Bypass ngrok browser warning on free tier
    'ngrok-skip-browser-warning': 'true',
    // Client authentication header for non-authenticated requests
    'X-Client-Auth': CLIENT_SECRET,
  },
};

const api = axios.create(defaultConfig);
export const apiWithoutAuth = axios.create(defaultConfig);

// Request interceptor - attach auth token when available
api.interceptors.request.use(
  async (config) => {
    try {
      // Allow callers to explicitly skip auth for endpoints like /login
      if (config.skipAuth || config.url?.includes('/login') || config.url?.includes('/register')) {
        return config;
      }

      // First try to get token from SecureStore
      let token = await SecureStore.getItemAsync('auth_token');
      
      // If not in SecureStore, try getting from Zustand store (dev mode)
      if (!token) {
        try {
          const { useAuthStore } = await import('../store');
          token = useAuthStore.getState().token;
        } catch (e) {
          // Ignore if import fails
        }
      }
      
      if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      logError(error, 'api.request');
    }

    return config;
  },
  (error) => {
    logError(error, 'api.request.error');
    return Promise.reject(error);
  }
);

// Response interceptor - parse messages, handle token refresh
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config || {};

    if (error.response) {
      try {
        const data = error.response.data;
        if (data?.message) error.message = data.message;
        else if (data?.errors) error.message = Object.values(data.errors).flat().join('\n');
        error.userMessage = parseApiError(error);
      } catch (e) {
        // ignore
      }
    } else {
      // Network error - no response from server
      error.message = 'Cannot connect to server. Please check your internet connection.';
      error.userMessage = 'Cannot connect to server. Please check your internet connection.';
      return Promise.reject(error);
    }

    // Only log errors that aren't expected during normal flow
    if (error.response?.status !== 401 && error.response?.status !== 402) {
      logError(error, 'api.response');
    }

    // Handle 401: try refresh once
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const authToken = await SecureStore.getItemAsync('auth_token');
        if (!authToken) return Promise.reject(error);

        const refreshToken = await SecureStore.getItemAsync('refresh_token');
        if (!refreshToken) return Promise.reject(error);

        const resp = await axios.post(`${API_BASE_URL}/auth/refresh`, { refresh_token: refreshToken });
        const newToken = resp.data?.token;
        if (newToken) {
          await SecureStore.setItemAsync('auth_token', newToken);
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        }
      } catch (refreshErr) {
        logError(refreshErr, 'api.refresh');
        await SecureStore.deleteItemAsync('auth_token');
        await SecureStore.deleteItemAsync('refresh_token');
        return Promise.reject(refreshErr);
      }
    }

    // Handle 402 Payment Required globally: navigate user to plan selection
    if (error.response?.status === 402) {
      // Defer navigation to ensure NavigationContainer is fully mounted
      // Only use isReadyRef to check - never directly access navigationRef
      setTimeout(() => {
        try {
          if (isReadyRef?.current === true) {
            navigate('PlanSelection');
          }
        } catch (e) {
          // Silently ignore
        }
      }, 300);
    }

    return Promise.reject(error);
  }
);

export default api;
