import api from './api';
import subscriptionPaymentService from './subscriptionPaymentService';
import notificationService from './notificationService';
import * as SecureStore from 'expo-secure-store';
import { downloadAsync, cacheDirectory } from 'expo-file-system/legacy';
import { logError } from '../utils/errorHandler';
import { useAuthStore } from '../store';
import { API_URL } from '../config';

// In-memory cache for subscription status to avoid frequent 402/401 checks
const SUBSCRIPTION_CACHE_TTL = 60 * 1000; // 60 seconds
let _subscriptionCache = {
  data: null,
  ts: 0,
  inFlight: null,
};

const invalidateSubscriptionCache = () => {
  _subscriptionCache = { data: null, ts: 0, inFlight: null };
};

const handleServiceError = (error, context) => {
  // Don't log 401 (Unauthorized) errors as they're expected and handled by UI
  if (error.response?.status === 401 || error.response?.data?.requires_auth) {
    // Silently throw for UI to handle
    throw error;
  }
  
  // Don't log 401 (Unauthorized) errors as they're expected when not logged in
  if (error.response?.status === 401 || error.response?.data?.requires_auth) {
    throw error;
  }
  
  // Log all other errors
  logError(error, context);
  throw error;
};

export const propertyService = {
  // Get all properties with filters
  getProperties: async (filters = {}) => {
    try {
      const response = await api.get('/properties', { params: filters });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'propertyService.getProperties');
    }
  },

  // Get single property details
  getProperty: async (id) => {
    try {
      const response = await api.get(`/properties/${id}`);
      return response.data.data;
    } catch (error) {
      handleServiceError(error, 'propertyService.getProperty');
    }
  },

  // Search properties
  searchProperties: async (query) => {
    try {
      const response = await api.get('/properties/search', {
        params: { q: query },
      });
      return response.data.data;
    } catch (error) {
      handleServiceError(error, 'propertyService.searchProperties');
    }
  },

  // Get properties by map bounds
  getPropertiesByMapBounds: async (bounds) => {
    try {
      const response = await api.get('/properties/map/bounds', {
        params: bounds,
      });
      return response.data.data;
    } catch (error) {
      handleServiceError(error, 'propertyService.getPropertiesByMapBounds');
    }
  },

  // Create property inquiry
  createInquiry: async (inquiryData) => {
    try {
      const response = await api.post('/properties/inquiries', inquiryData);
      return response.data;
    } catch (error) {
      handleServiceError(error, 'propertyService.createInquiry');
    }
  },

  // Get user inquiries
  getUserInquiries: async () => {
    try {
      const response = await api.get('/properties/my-inquiries');
      return response.data.data;
    } catch (error) {
      handleServiceError(error, 'propertyService.getUserInquiries');
    }
  },

  // Check subscription status (alias for mobile code expecting PropertyAPI.checkSubscriptionStatus)
  checkSubscriptionStatus: async () => {
    try {
      const now = Date.now();
      // Serve from cache if fresh
      if (_subscriptionCache.data && (now - _subscriptionCache.ts) < SUBSCRIPTION_CACHE_TTL) {
        return _subscriptionCache.data;
      }

      // If there's an in-flight request, reuse it
      if (_subscriptionCache.inFlight) return await _subscriptionCache.inFlight;

      _subscriptionCache.inFlight = api.get('/subscription/status')
        .then((res) => {
          _subscriptionCache.data = res.data;
          _subscriptionCache.ts = Date.now();
          _subscriptionCache.inFlight = null;
          return res.data;
        })
        .catch((err) => {
          _subscriptionCache.inFlight = null;
          throw err;
        });

      return await _subscriptionCache.inFlight;
    } catch (error) {
      // If unauthorized, return safe default
      if (error.response?.status === 401) return { has_active_subscription: false };
      // If server reports auth/subscription required, return that shape so callers can react
      if (error.response?.status === 401 || error.response?.data?.requires_auth) {
        return { has_active_subscription: false, requires_auth: true, data: error.response?.data };
      }
      handleServiceError(error, 'propertyService.checkSubscriptionStatus');
    }
  },
  
  // Clear subscription cache (called after payment completion)
  clearSubscriptionCache: () => {
    _subscriptionCache.data = null;
    _subscriptionCache.ts = 0;
    _subscriptionCache.inFlight = null;
    console.log('🔄 Subscription cache cleared');
  },
};

export const paymentService = {
  // Initiate payment. Accept either a rent id or a property id.
  initiatePayment: async (rentId = null, amount = null, propertyId = null) => {
    const maxAttempts = 3;
    const payload = {};
    // If a rentId is supplied, verify it exists and is accessible to the tenant
    // to avoid sending invalid rent ids to the backend (which returns 404).
    if (rentId != null) {
      try {
        await api.get(`/rents/${rentId}`);
      } catch (verifyErr) {
        // Surface verification errors immediately so callers can handle (UI shows helpful message)
        handleServiceError(verifyErr, 'paymentService.initiatePayment.verifyRent');
      }
    }
    if (rentId != null) payload.rent_id = rentId;
    else if (propertyId != null) payload.property_id = propertyId;
    if (amount != null) payload.amount = amount;

    const delay = (ms) => new Promise((res) => setTimeout(res, ms));

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await api.post('/payments/initiate', payload);
        return response.data;
      } catch (error) {
        const status = error?.response?.status;

        // Do not retry for client errors other than 429
        if (status && status !== 429 && status < 500) {
          // Surface validation/404 errors immediately
          handleServiceError(error, 'paymentService.initiatePayment');
        }

        // If 429 Too Many Requests, respect Retry-After header if present
        if (status === 429) {
          const ra = error.response.headers?.['retry-after'];
          const wait = ra ? parseInt(ra, 10) * 1000 : Math.min(1000 * 2 ** attempt, 10000);
          await delay(wait);
          continue; // retry
        }

        // Retry for server errors (5xx) or network errors
        if (!status || (status >= 500 && status < 600)) {
          if (attempt < maxAttempts) {
            // exponential backoff
            const backoff = Math.min(500 * 2 ** attempt, 5000);
            await delay(backoff);
            continue;
          }
        }

        // If we've exhausted retries or it's an unexpected status, surface error
        handleServiceError(error, 'paymentService.initiatePayment');
      }
    }
  },

  // Check payment status
  checkPaymentStatus: async (reference) => {
    try {
      // Use POST endpoint with reference or payment_id parameter
      const response = await api.post('/payments/status', { 
        reference: reference 
      });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'paymentService.checkPaymentStatus');
    }
  },

  // Get payment history
  getPaymentHistory: async (params = {}) => {
    try {
      const response = await api.get('/payments/history', { params });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'paymentService.getPaymentHistory');
    }
  },

  // Get payment channels
  getPaymentChannels: async () => {
    try {
      const response = await api.get('/payments/channels');
      return response.data;
    } catch (error) {
      handleServiceError(error, 'paymentService.getPaymentChannels');
    }
  },

  // Download payment receipt as PDF
  downloadReceiptPdf: async (paymentId, fileUri) => {
    try {
      const token = await SecureStore.getItemAsync('authToken') || useAuthStore.getState().token;
      const url = `${API_URL}/api/receipts/${paymentId}/pdf`;
      
      console.log('📥 Downloading PDF from:', url);
      
      // Use legacy downloadAsync for React Native
      const { uri } = await downloadAsync(
        url,
        fileUri,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/pdf',
          },
        }
      );
      
      console.log('✅ PDF downloaded to:', uri);
      return uri;
    } catch (error) {
      console.error('PDF download error:', error);
      handleServiceError(error, 'paymentService.downloadReceiptPdf');
    }
  },

  // Download payment receipt as JSON
  downloadReceiptJson: async (paymentId) => {
    try {
      const response = await api.get(`/receipts/${paymentId}/json`);
      return response.data;
    } catch (error) {
      handleServiceError(error, 'paymentService.downloadReceiptJson');
    }
  },

  // Dispatch payment due alerts (admin/landlord only)
  sendDueAlerts: async () => {
    try {
      const response = await api.post('/rents/send-due-alerts');
      return response.data;
    } catch (error) {
      handleServiceError(error, 'paymentService.sendDueAlerts');
    }
  },
};

export const rentService = {
  // Get tenant's rents
  getTenantRents: async (params = {}) => {
    try {
      const response = await api.get('/rents', { params });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'rentService.getTenantRents');
    }
  },

  // Get landlord's rents
  getLandlordRents: async (params = {}) => {
    try {
      const response = await api.get('/rents', { params });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'rentService.getLandlordRents');
    }
  },

  // Get single rent details
  getRent: async (id) => {
    try {
      const response = await api.get(`/rents/${id}`);
      return response.data.data;
    } catch (error) {
      handleServiceError(error, 'rentService.getRent');
    }
  },

  // Create a new rent record
  createRent: async (rentData) => {
    try {
      const response = await api.post('/rents', rentData);
      return response.data;
    } catch (error) {
      handleServiceError(error, 'rentService.createRent');
    }
  },
};

export const priceAlertService = {
  // Create price alert
  createAlert: async (alertData) => {
    try {
      const response = await api.post('/price-alerts', alertData);
      return response.data;
    } catch (error) {
      handleServiceError(error, 'priceAlertService.createAlert');
    }
  },

  // Get user alerts
  getUserAlerts: async () => {
    try {
      const response = await api.get('/price-alerts/my-alerts');
      return response.data.data;
    } catch (error) {
      handleServiceError(error, 'priceAlertService.getUserAlerts');
    }
  },

  // Delete alert
  deleteAlert: async (alertId) => {
    try {
      const response = await api.delete(`/price-alerts/${alertId}`);
      return response.data;
    } catch (error) {
      handleServiceError(error, 'priceAlertService.deleteAlert');
    }
  },
};

export const reportingService = {
    // Get tax report for a property and year
    getTaxReport: async (propertyId, year) => {
      try {
        const response = await api.get(`/reports/tax-report/${propertyId}`, { params: { year } });
        return response.data;
      } catch (error) {
        if (error?.response?.status === 404) {
          return { data: null, message: 'Tax report not available yet' };
        }
        handleServiceError(error, 'reportingService.getTaxReport');
      }
    },
  // Get market report
  getMarketReport: async (params = {}) => {
    try {
      const response = await api.get('/reports/market', { params });
      return response.data;
    } catch (error) {
      // If backend route is not implemented, return empty shape instead of crashing
      if (error?.response?.status === 404) {
        return { data: [], message: 'Market report not available yet' };
      }
      handleServiceError(error, 'reportingService.getMarketReport');
    }
  },

  // Get landlord report
  getLandlordReport: async (params = {}) => {
    try {
      const response = await api.get('/reports/landlord', { params });
      return response.data;
    } catch (error) {
      // If backend route is not implemented, return empty shape instead of crashing
      if (error?.response?.status === 404) {
        return { data: [], message: 'Landlord report not available yet' };
      }
      handleServiceError(error, 'reportingService.getLandlordReport');
    }
  },
  
  // Get landlord's properties for report filtering
  getLandlordProperties: async () => {
    try {
      const response = await api.get('/reports/landlord/properties');
      return response.data;
    } catch (error) {
      if (error?.response?.status === 404) {
        return { data: [], message: 'Properties not available' };
      }
      handleServiceError(error, 'reportingService.getLandlordProperties');
    }
  },

  // Export report
  exportReport: async (type, params = {}) => {
    try {
      const response = await api.get(`/reports/export/${type}`, {
        params,
        responseType: 'blob',
      });
      return response.data;
    } catch (error) {
      if (error?.response?.status === 404) {
        return { data: null, message: 'Export not available yet' };
      }
      handleServiceError(error, 'reportingService.exportReport');
    }
  },
};

// Authentication Service
// Authentication Service
export const authService = {
  // Register new user
  register: async (userData) => {
    try {
      console.log('authService.register: sending request to /auth/register');
      const response = await api.post('/auth/register', userData, { skipAuth: true });
      console.log('authService.register: received response', {
        success: response.data?.success,
        hasToken: !!response.data?.token,
        hasUser: !!response.data?.user
      });
      
      // DEV: Token persistence disabled
      console.log('🔓 DEV MODE: Token will not be saved after registration');
      
      // Store auth tokens in secure storage
      if (false && response.data.token) { // DEV: Disabled
        try {
          await SecureStore.setItemAsync('auth_token', response.data.token);
          console.debug('authService.register: saved auth_token to SecureStore');
        } catch (e) {
          console.warn('authService.register: failed to save auth_token', e?.message || e);
        }
      }
      if (response.data.refresh_token) {
        try {
          await SecureStore.setItemAsync('refresh_token', response.data.refresh_token);
          console.debug('authService.register: saved refresh_token to SecureStore');
        } catch (e) {
          console.warn('authService.register: failed to save refresh_token', e?.message || e);
        }
      }
      
      return response.data;
    } catch (error) {
      handleServiceError(error, 'authService.register');
    }
  },

  // Login user
  login: async (credentials, remember = false) => { // DEV: Disabled remember me
    try {
      const response = await api.post('/auth/login', credentials);
      
      console.log('🔓 DEV MODE: Token persistence disabled - tokens will not be saved');
      
      // Store auth tokens in secure storage when requested
      if (remember && response.data.token) {
        try {
          await SecureStore.setItemAsync('auth_token', response.data.token);
          console.debug('authService.login: saved auth_token to SecureStore');
        } catch (e) {
          console.warn('authService.login: failed to save auth_token', e?.message || e);
        }
      } else if (!remember) {
        try { await SecureStore.deleteItemAsync('auth_token'); } catch (e) {}
      }

      if (remember && response.data.refresh_token) {
        try {
          await SecureStore.setItemAsync('refresh_token', response.data.refresh_token);
          console.debug('authService.login: saved refresh_token to SecureStore');
        } catch (e) {
          console.warn('authService.login: failed to save refresh_token', e?.message || e);
        }
      } else if (!remember) {
        try { await SecureStore.deleteItemAsync('refresh_token'); } catch (e) {}
      }
      
      return response.data;
    } catch (error) {
      handleServiceError(error, 'authService.login');
    }
  },

  // Logout user
  logout: async () => {
    try {
      await api.post('/auth/logout');
      return { success: true };
    } catch (error) {
      handleServiceError(error, 'authService.logout');
    }
  },

  // Get current user profile
  getCurrentUser: async () => {
    try {
      const response = await api.get('/auth/me');
      return response.data;
    } catch (error) {
      handleServiceError(error, 'authService.getCurrentUser');
    }
  },

  // Update user profile
  updateProfile: async (userData) => {
    try {
      const response = await api.put('/auth/profile', userData);
      return response.data;
    } catch (error) {
      handleServiceError(error, 'authService.updateProfile');
    }
  },

  // Forgot password
  forgotPassword: async (email) => {
    try {
      console.log('authService.forgotPassword: sending request');
      const response = await api.post('/auth/forgot-password', { email }, { skipAuth: true });
      console.log('authService.forgotPassword: success');
      return response.data;
    } catch (error) {
      console.error('authService.forgotPassword: error', error.response?.data);
      handleServiceError(error, 'authService.forgotPassword');
    }
  },

  // Reset password
  resetPassword: async (token, email, password, passwordConfirmation) => {
    try {
      console.log('authService.resetPassword: sending request');
      const response = await api.post('/auth/reset-password', {
        token,
        email,
        password,
        password_confirmation: passwordConfirmation,
      }, { skipAuth: true });
      console.log('authService.resetPassword: success');
      return response.data;
    } catch (error) {
      console.error('authService.resetPassword: error', error.response?.data);
      handleServiceError(error, 'authService.resetPassword');
    }
  },

  // Change password (authenticated)
  changePassword: async ({ current_password, new_password, new_password_confirmation }) => {
    try {
      const response = await api.post('/auth/change-password', {
        current_password,
        new_password,
        new_password_confirmation,
      });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'authService.changePassword');
    }
  },

  // Validate token and check payment status
  validateToken: async () => {
    try {
      console.log('🔍 authService.validateToken: checking token validity and payment status');
      const response = await api.get('/auth/me');
      const userData = response.data;
      
      // Check if user has payment-related data
      const hasActiveSubscription = userData?.user?.has_active_subscription || 
                                    userData?.user?.subscription_plan?.status === 'active';
      
      console.log('✅ authService.validateToken: token valid', {
        hasUser: !!userData?.user,
        hasActiveSubscription,
        subscriptionStatus: userData?.user?.subscription_plan?.status
      });
      
      return {
        valid: true,
        user: userData.user,
        hasActiveSubscription,
        paymentStatus: userData?.user?.subscription_plan?.status || null
      };
    } catch (error) {
      const status = error?.response?.status;
      const errorData = error?.response?.data;
      
      console.log('❌ authService.validateToken: validation failed', {
        status,
        message: errorData?.message,
        requiresPayment: errorData?.requires_payment
      });
      
      // Handle specific error cases
      if (status === 401) {
        return {
          valid: false,
          error: 'Token expired or invalid',
          requiresAuth: true
        };
      }
      
      if (status === 402 || errorData?.requires_payment) {
        return {
          valid: true,
          user: errorData?.user || null,
          hasActiveSubscription: false,
          paymentStatus: 'expired',
          error: errorData?.message || 'Payment required',
          requiresPayment: true
        };
      }
      
      // For other errors, treat as invalid
      return {
        valid: false,
        error: errorData?.message || 'Token validation failed',
        requiresAuth: true
      };
    }
  },
};

// Subscription Service
export const subscriptionService = {
  // Get available plans
  getPlans: async (filters = {}) => {
    try {
      const response = await api.get('/subscriptions/plans', { params: filters });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'subscriptionService.getPlans');
    }
  },

  // Subscribe to a plan
  subscribeToPlan: async (subscriptionData) => {
    try {
      const response = await api.post('/subscriptions/subscribe', subscriptionData);
      // Subscription changed - invalidate cache so callers will fetch fresh status
      try { invalidateSubscriptionCache(); } catch (e) { /* ignore */ }
      return response.data;
    } catch (error) {
      handleServiceError(error, 'subscriptionService.subscribeToPlan');
    }
  },

  // Get current subscription
  getCurrentSubscription: async () => {
    try {
      const response = await api.get('/subscriptions/current');
      return response.data;
    } catch (error) {
      // If backend route not found (404), return null (no active subscription)
      if (error.response?.status === 404) {
        console.warn('Backend subscription endpoint not found, returning no subscription');
        return { subscription: null };
      }
      handleServiceError(error, 'subscriptionService.getCurrentSubscription');
    }
  },

  // Check subscription status (mobile-friendly endpoint)
  checkStatus: async () => {
    try {
      const now = Date.now();
      if (_subscriptionCache.data && (now - _subscriptionCache.ts) < SUBSCRIPTION_CACHE_TTL) {
        return _subscriptionCache.data;
      }

      if (_subscriptionCache.inFlight) return await _subscriptionCache.inFlight;

      _subscriptionCache.inFlight = api.get('/subscription/status')
        .then((res) => {
          _subscriptionCache.data = res.data;
          _subscriptionCache.ts = Date.now();
          _subscriptionCache.inFlight = null;
          return res.data;
        })
        .catch((err) => {
          _subscriptionCache.inFlight = null;
          throw err;
        });

      return await _subscriptionCache.inFlight;
    } catch (error) {
      if (error.response?.status === 401) return { has_active_subscription: false };
      if (error.response?.status === 401 || error.response?.data?.requires_auth) {
        return { has_active_subscription: false, requires_auth: true, data: error.response?.data };
      }
      handleServiceError(error, 'subscriptionService.checkStatus');
    }
  },

  // Get subscription history
  getSubscriptionHistory: async () => {
    try {
      const response = await api.get('/subscriptions/history');
      return response.data;
    } catch (error) {
      handleServiceError(error, 'subscriptionService.getSubscriptionHistory');
    }
  },

  // Cancel subscription
  cancelSubscription: async () => {
    try {
      const response = await api.post('/subscriptions/cancel');
      return response.data;
    } catch (error) {
      handleServiceError(error, 'subscriptionService.cancelSubscription');
    }
  },

  // Upgrade/Downgrade plan
  changePlan: async (planId) => {
    try {
      const response = await api.post('/subscriptions/change-plan', { plan_id: planId });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'subscriptionService.changePlan');
    }
  },

  // Renew subscription
  renewSubscription: async () => {
    try {
      const response = await api.post('/subscriptions/renew');
      return response.data;
    } catch (error) {
      handleServiceError(error, 'subscriptionService.renewSubscription');
    }
  },

  // Initiate subscription payment (ModemPay integration)
  initiateSubscriptionPayment: async (paymentData) => {
    try {
      // Ensure backend receives callback/return URLs required by Modem Pay
      const base = (api.defaults && api.defaults.baseURL) ? api.defaults.baseURL.replace(/\/$/, '') : '';
      const payload = Object.assign({}, paymentData, {
        callback_url: paymentData.callback_url || (base + '/subscription-payments/webhook'),
        // Prefer a secure HTTPS return page the server can control. The server will
        // attempt to deep-link into the app but will fall back to an HTTPS page
        // that posts a message into the WebView. This avoids failing redirects when
        // the app is not installed or when testing in a browser/Expo Go.
        // Use the static public return page created on the backend for consistent behavior.
        return_url: paymentData.return_url || (base + '/payment-return.html'),
        cancel_url: paymentData.cancel_url || (base + '/payment-return.html?status=cancelled'),
      });

      const response = await api.post('/subscription-payments/initiate', payload);
      return response.data;
    } catch (error) {
      handleServiceError(error, 'subscriptionService.initiateSubscriptionPayment');
    }
  },

  // Verify subscription payment
  verifySubscriptionPayment: async (reference) => {
    try {
      const response = await api.post('/subscription-payments/verify', { reference });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'subscriptionService.verifySubscriptionPayment');
    }
  },

  // Activate subscription after payment
  activateSubscription: async () => {
    try {
      const response = await api.post('/subscription-payments/activate');
      // Activation changed subscription state; invalidate cache
      try { invalidateSubscriptionCache(); } catch (e) { /* ignore */ }
      return response.data;
    } catch (error) {
      handleServiceError(error, 'subscriptionService.activateSubscription');
    }
  },

  // Get pending activation
  getPendingActivation: async () => {
    try {
      const response = await api.get('/subscription-payments/pending');
      return response.data;
    } catch (error) {
      handleServiceError(error, 'subscriptionService.getPendingActivation');
    }
  },
};

// Export subscription payment helper
export { subscriptionPaymentService, notificationService };

// Property Posting Service (Plan-based)
export const propertyPostingService = {
  // Create property (respects plan limits)
  createProperty: async (propertyData = {}, imageFiles = []) => {
    try {
      const formData = buildPropertyFormData(propertyData, imageFiles);
      const response = await api.post('/properties', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'propertyPostingService.createProperty');
    }
  },

  // Update property
  updateProperty: async (id, propertyData = {}, imageFiles = []) => {
    try {
      const formData = buildPropertyFormData(propertyData, imageFiles);
      const response = await api.put(`/properties/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'propertyPostingService.updateProperty');
    }
  },

  // Delete property
  deleteProperty: async (id) => {
    try {
      const response = await api.delete(`/properties/${id}`);
      return response.data;
    } catch (error) {
      handleServiceError(error, 'propertyPostingService.deleteProperty');
    }
  },

  // Get user's properties
  getUserProperties: async (filters = {}) => {
    try {
      const response = await api.get('/properties/my-listings', { params: filters });
      return response.data;
    } catch (error) {
      // Gracefully handle missing endpoint so UI can still render
      if (error?.response?.status === 404) {
        return { data: [] };
      }
      handleServiceError(error, 'propertyPostingService.getUserProperties');
    }
  },

  // Check plan limits
  checkPlanLimits: async () => {
    try {
      const response = await api.get('/properties/plan-limits');
      return response.data;
    } catch (error) {
      // Return default limits if endpoint not available
      return {
        max_listings: 5,
        current_listings: 0,
        can_post: true,
        area_coverage: 'urban',
        featured_slots: 0,
      };
    }
  },

  // Upload property images
  uploadPropertyImages: async (propertyId, images) => {
    try {
      const formData = new FormData();
      formData.append('property_id', propertyId);

      images.forEach((image, index) => {
        formData.append(`images[${index}]`, {
          uri: image.uri,
          type: image.type || 'image/jpeg',
          name: image.name || `photo_${index}.jpg`,
        });
      });

      const response = await api.post('/properties/images', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'propertyPostingService.uploadPropertyImages');
    }
  },
};

// Helper to build multipart form-data for property create/update
const buildPropertyFormData = (propertyData = {}, imageFiles = []) => {
  const formData = new FormData();

  const appendIfDefined = (key, value) => {
    if (value === undefined || value === null) return;
    const normalized = typeof value === 'boolean' ? Number(value) : value;
    formData.append(key, normalized);
  };

  // Primitive fields
  appendIfDefined('title', propertyData.title);
  appendIfDefined('description', propertyData.description);
  appendIfDefined('property_type', propertyData.property_type);
  appendIfDefined('furnishing', propertyData.furnishing);
  appendIfDefined('bedrooms', propertyData.bedrooms);
  appendIfDefined('bathrooms', propertyData.bathrooms);
  appendIfDefined('monthly_rent', propertyData.monthly_rent);
  appendIfDefined('location_zone_id', propertyData.location_zone_id);
  appendIfDefined('address', propertyData.address);
  appendIfDefined('size_sqft', propertyData.size_sqft);
  appendIfDefined('currency', propertyData.currency);
  appendIfDefined('is_available', propertyData.is_available);
  appendIfDefined('is_featured', propertyData.is_featured);
  appendIfDefined('is_verified', propertyData.is_verified);
  appendIfDefined('replace_images', propertyData.replace_images);

  // Array fields
  if (Array.isArray(propertyData.amenities)) {
    propertyData.amenities.forEach((amenity) => {
      formData.append('amenities[]', amenity);
    });
  }

  if (Array.isArray(propertyData.images)) {
    propertyData.images.forEach((url) => {
      formData.append('images[]', url);
    });
  }

  imageFiles.forEach((file, index) => {
    if (!file?.uri) return;
    formData.append('image_files[]', {
      uri: file.uri,
      type: file.type || 'image/jpeg',
      name: file.name || `photo_${index}.jpg`,
    });
  });

  return formData;
};

