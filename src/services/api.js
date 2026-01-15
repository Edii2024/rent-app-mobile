import axios from 'axios';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { logError, parseApiError } from '../utils/errorHandler';
import { navigate, isReadyRef } from '../navigation/NavigationService';

// Laravel API Base URL
const DEFAULT_LOCAL_URL = Platform.OS === 'android'
  ? 'http://10.40.1.119:8000/api'
  : 'http://localhost:8000/api';

const HOST = process.env.EXPO_PUBLIC_HOST || 'localhost';
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || `http://10.40.1.119:8000/api` || DEFAULT_LOCAL_URL;

const defaultConfig = {
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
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

      const token = await SecureStore.getItemAsync('auth_token');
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
      error.message = 'Network error. Please check your internet connection.';
      return Promise.reject(error);
    }

    logError(error, 'api.response');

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
      try {
        if (isReadyRef.current) {
          navigate('PlanSelection');
        }
      } catch (e) {
        // ignore navigation failures
      }
    }

    return Promise.reject(error);
  }
);

export default api;
