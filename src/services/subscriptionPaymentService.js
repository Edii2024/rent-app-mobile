// Subscription Payment Service for React Native
// Add this to: src/services/subscriptionPaymentService.js

import api from './api'; // Your API service

class SubscriptionPaymentService {
  /**
   * Initiate payment for a subscription plan
   * @param {number} planId - The subscription plan ID
   * @param {string} paymentMethod - 'modempay', 'cash', or 'bank_transfer'
   * @param {string} phone - Required for ModemPay (optional for others)
   * @param {string} notes - Optional payment notes
   */
  async initiatePayment(planId, paymentMethod, phone = null, notes = null) {
    try {
      const response = await api.post('/subscription-payments/initiate', {
        plan_id: planId,
        payment_method: paymentMethod,
        phone,
        notes,
      });

      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      // Check if user already paid
      if (error.response?.data?.redirect === 'activate') {
        return {
          success: false,
          alreadyPaid: true,
          message: error.response.data.message,
        };
      }

      return {
        success: false,
        error: error.response?.data?.message || 'Payment initiation failed',
      };
    }
  }

  /**
   * Verify payment status
   * @param {string} reference - Payment reference from initiation
   */
  async verifyPayment(reference) {
    try {
      const response = await api.post('/subscription-payments/verify', {
        reference,
      });

      return {
        success: true,
        payment: response.data.payment,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Payment verification failed',
      };
    }
  }

  /**
   * Activate subscription using completed payment
   */
  async activateSubscription() {
    try {
      const response = await api.post('/subscription-payments/activate');

      return {
        success: true,
        subscription: response.data.subscription,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Subscription activation failed',
      };
    }
  }

  /**
   * Get payment history for current user
   */
  async getPaymentHistory() {
    try {
      const response = await api.get('/subscription-payments/history');

      return {
        success: true,
        payments: response.data.payments,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Failed to fetch payment history',
      };
    }
  }

  /**
   * Check if user has pending activation
   */
  async checkPendingActivation() {
    try {
      const response = await api.get('/subscription-payments/pending');

      return {
        success: true,
        hasPending: response.data.has_pending,
        payment: response.data.payment,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Failed to check pending activation',
      };
    }
  }

  /**
   * Complete payment flow for ModemPay
   * @param {number} planId - The subscription plan ID
   * @param {string} phone - User's phone number
   */
  async processModemPayPayment(planId, phone) {
    // Step 1: Initiate payment
    const initResult = await this.initiatePayment(planId, 'modempay', phone);

    if (!initResult.success) {
      if (initResult.alreadyPaid) {
        // User already paid, activate directly
        return this.activateSubscription();
      }
      return initResult;
    }

    const { payment_url, reference, plan } = initResult.data.payment;

    return {
      success: true,
      paymentUrl: payment_url,
      reference,
      plan, // Include full plan details
      message: 'Payment initiated. User should be redirected to payment gateway.',
    };
  }

  /**
   * Handle return from ModemPay gateway
   * @param {string} reference - Payment reference
   */
  async handleModemPayReturn(reference) {
    // Step 1: Verify payment
    const verifyResult = await this.verifyPayment(reference);

    if (!verifyResult.success) {
      return verifyResult;
    }

    if (verifyResult.payment.status !== 'completed') {
      return {
        success: false,
        error: 'Payment was not completed successfully',
      };
    }

    // Step 2: Activate subscription
    return this.activateSubscription();
  }
}

export default new SubscriptionPaymentService();
