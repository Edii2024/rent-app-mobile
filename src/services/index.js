import api from './api';
import * as SecureStore from 'expo-secure-store';
import { logError } from '../utils/errorHandler';

const handleServiceError = (error, context) => {
  // Don't log 402 (Payment Required) errors as they're expected and handled by UI
  if (error.response?.status === 402 || error.response?.data?.requires_subscription) {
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
      const response = await api.get('/subscription/status');
      return response.data;
    } catch (error) {
      // If unauthorized, return safe default
      if (error.response?.status === 401) return { has_active_subscription: false };
      handleServiceError(error, 'propertyService.checkSubscriptionStatus');
    }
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
      const response = await api.get(`/payments/status/${reference}`);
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
  downloadReceiptPdf: async (paymentId) => {
    try {
      const response = await api.get(`/receipts/${paymentId}/pdf`, { responseType: 'blob' });
      return response.data;
    } catch (error) {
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
      const response = await api.post('/auth/register', userData);
      
      // Store auth tokens in secure storage
      if (response.data.token) {
        await SecureStore.setItemAsync('auth_token', response.data.token);
      }
      if (response.data.refresh_token) {
        await SecureStore.setItemAsync('refresh_token', response.data.refresh_token);
      }
      
      return response.data;
    } catch (error) {
      handleServiceError(error, 'authService.register');
    }
  },

  // Login user
  login: async (credentials, remember = true) => {
    try {
      const response = await api.post('/auth/login', credentials);
      
      // Store auth tokens in secure storage when requested
      if (remember && response.data.token) {
        await SecureStore.setItemAsync('auth_token', response.data.token);
      } else if (!remember) {
        await SecureStore.deleteItemAsync('auth_token');
      }

      if (remember && response.data.refresh_token) {
        await SecureStore.setItemAsync('refresh_token', response.data.refresh_token);
      } else if (!remember) {
        await SecureStore.deleteItemAsync('refresh_token');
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
      const response = await api.post('/auth/forgot-password', { email });
      return response.data;
    } catch (error) {
      handleServiceError(error, 'authService.forgotPassword');
    }
  },

  // Reset password
  resetPassword: async (token, password, passwordConfirmation) => {
    try {
      const response = await api.post('/auth/reset-password', {
        token,
        password,
        password_confirmation: passwordConfirmation,
      });
      return response.data;
    } catch (error) {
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
};

// Mock subscription plans (fallback when backend is not ready)
const MOCK_SUBSCRIPTION_PLANS = {
  plans: [
    {
      id: 1,
      name: 'Basic',
      price: 9.99,
      currency: 'USD',
      billing_cycle: 'monthly',
      features: [
        'Post up to 5 properties',
        'Basic property listing',
        'Email support',
        'Valid for 30 days',
      ],
      max_properties: 5,
      duration_days: 30,
      is_popular: false,
    },
    {
      id: 2,
      name: 'Professional',
      price: 24.99,
      currency: 'USD',
      billing_cycle: 'monthly',
      features: [
        'Post up to 20 properties',
        'Featured listings',
        'Priority email support',
        'Analytics dashboard',
        'Valid for 30 days',
      ],
      max_properties: 20,
      duration_days: 30,
      is_popular: true,
    },
    {
      id: 3,
      name: 'Enterprise',
      price: 49.99,
      currency: 'USD',
      billing_cycle: 'monthly',
      features: [
        'Unlimited properties',
        'Premium featured listings',
        '24/7 priority support',
        'Advanced analytics',
        'API access',
        'Valid for 30 days',
      ],
      max_properties: -1, // unlimited
      duration_days: 30,
      is_popular: false,
    },
  ],
};

// Subscription Service
export const subscriptionService = {
  // Get available plans
  getPlans: async () => {
    try {
      const response = await api.get('/subscriptions/plans');
      return response.data;
    } catch (error) {
      // If backend route not found (404), not authenticated (401), or network error, use mock data
      if (error.response?.status === 404 || error.response?.status === 401 || !error.response) {
        console.warn('Backend subscription endpoint not available, using mock data');
        return MOCK_SUBSCRIPTION_PLANS;
      }
      handleServiceError(error, 'subscriptionService.getPlans');
    }
  },

  // Subscribe to a plan
  subscribeToPlan: async (subscriptionData) => {
    try {
      const response = await api.post('/subscriptions/subscribe', subscriptionData);
      return response.data;
    } catch (error) {
      // If backend route not found (404), not authenticated (401), or network error, use mock response
      if (error.response?.status === 404 || error.response?.status === 401 || !error.response) {
        console.warn('Backend subscription endpoint not available, using mock subscription');
        const selectedPlan = MOCK_SUBSCRIPTION_PLANS.plans.find(
          plan => plan.id === subscriptionData.plan_id
        );
        return {
          subscription: {
            id: Date.now(),
            plan_id: subscriptionData.plan_id,
            plan_name: selectedPlan?.name || 'Unknown',
            status: 'active',
            start_date: new Date().toISOString(),
            end_date: new Date(Date.now() + (selectedPlan?.duration_days || 30) * 24 * 60 * 60 * 1000).toISOString(),
            max_properties: selectedPlan?.max_properties || 5,
            is_mock: true,
          },
        };
      }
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
      const response = await api.get('/subscription/status');
      return response.data;
    } catch (error) {
      // On error, return a safe default shape
      if (error.response?.status === 401) {
        return { has_active_subscription: false };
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
        return_url: paymentData.return_url || 'rentapp://payment/success',
        cancel_url: paymentData.cancel_url || 'rentapp://payment/cancel',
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

