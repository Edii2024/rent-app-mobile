import api from './api';

export const paymentPollingService = {
  pollPaymentStatus: async (paymentId, options = {}) => {
    const {
      maxAttempts = 30,
      interval = 2000,
      onProgress = null,
      onSuccess = null,
      onError = null,
    } = options;

    let attempts = 0;

    const poll = async () => {
      attempts++;
      try {
        const response = await api.post('/payments/status', { payment_id: paymentId });
        const data = response.data;

        if (onProgress) onProgress({ attempt: attempts, status: data.payment_status, subscriptionActive: data.subscription_active, message: data.message });

        if (data.payment_status === 'completed' && data.subscription_active) {
          if (onSuccess) onSuccess(data);
          return { success: true, data, attempts };
        }

        if (data.payment_status === 'failed') {
          if (onError) onError(new Error('Payment failed'));
          return { success: false, error: 'Payment failed', data };
        }

        if (attempts >= maxAttempts) {
          if (onError) onError(new Error('Payment status check timeout'));
          return { success: false, error: 'Timeout waiting for payment confirmation', data };
        }

        // wait and retry
        await new Promise((res) => setTimeout(res, interval));
        return await poll();
      } catch (error) {
        if (onError) onError(error);
        return { success: false, error: error.message, attempts };
      }
    };

    return poll();
  },

  checkSubscriptionStatus: async () => {
    try {
      const response = await api.get('/subscription/status');
      return { success: true, data: response.data };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
};

export default paymentPollingService;
