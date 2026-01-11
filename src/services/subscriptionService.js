import api from './api';

const subscriptionService = {
  // Check subscription status
  checkStatus: async () => {
    try {
      const response = await api.get('/subscription/status');
      return { success: true, data: response.data };
    } catch (error) {
      console.error('Subscription status check failed:', error?.response?.data || error.message);
      return { success: false, error: error.message, data: null };
    }
  },

  // Get available plans
  getPlans: async () => {
    try {
      const response = await api.get('/subscriptions/plans');
      return { success: true, data: response.data.plans || [] };
    } catch (error) {
      return { success: false, error: error.message, data: [] };
    }
  },

  // Create subscription (initialize payment)
  createSubscription: async (planId) => {
    try {
      const response = await api.post('/subscribe', { plan_id: planId });
      return { success: true, data: response.data };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message, data: null };
    }
  },

  // Check payment status
  checkPaymentStatus: async (paymentId, subscriptionId) => {
    try {
      const response = await api.post('/payments/status', {
        payment_id: paymentId,
        subscription_id: subscriptionId,
      });
      return { success: true, data: response.data };
    } catch (error) {
      return { success: false, error: error.message, data: null };
    }
  },

  // Poll payment status until completed
  pollPaymentStatus: async (paymentId, subscriptionId, maxAttempts = 30, interval = 2000) => {
    return new Promise((resolve, reject) => {
      let attempts = 0;

      const checkStatus = async () => {
        attempts++;

        try {
          const result = await subscriptionService.checkPaymentStatus(paymentId, subscriptionId);

          if (result.success && result.data.status === 'completed') {
            resolve(result.data);
            return;
          }

          if (attempts >= maxAttempts) {
            reject(new Error('Payment status check timeout'));
            return;
          }

          setTimeout(checkStatus, interval);
        } catch (error) {
          reject(error);
        }
      };

      checkStatus();
    });
  },

  // Get current subscription
  getCurrentSubscription: async () => {
    try {
      const response = await api.get('/subscriptions/current');
      return { success: true, data: response.data.subscription };
    } catch (error) {
      return { success: false, error: error.message, data: null };
    }
  }
};

export default subscriptionService;
