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
      // Detect backend response indicating user already has an active subscription
      const resp = error.response?.data;
      if (resp?.subscription || (resp?.message && String(resp.message).toLowerCase().includes('already have an active subscription'))) {
        return {
          success: false,
          alreadyPaid: true,
          message: resp?.message || 'You already have an active subscription',
          subscription: resp?.subscription || null,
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

    // Handle backend indicating an existing active subscription even when returned as 200
    if (!initResult.success) {
      if (initResult.alreadyPaid) {
        return {
          success: false,
          alreadyPaid: true,
          message: initResult.message,
          subscription: initResult.subscription || null,
        };
      }

      return initResult;
    }

    // Some backend responses may return 200 with an 'already_subscribed' flag
    const respData = initResult.data || {};
    if (respData.already_subscribed || respData.already_paid || (respData.subscription && respData.subscription.status === 'active')) {
      return {
        success: false,
        alreadyPaid: true,
        message: respData.message || 'You already have an active subscription',
        subscription: respData.subscription || null,
      };
    }

    // Normal initiation path expects a payment payload
    const payment = respData.payment || {};
    const payment_url = payment.payment_url || payment.paymentUrl || respData.payment_url;
    const reference = payment.reference || payment.payment_reference || respData.reference;
    const plan = respData.plan || payment.plan || respData.payment?.plan || null;

    return {
      success: true,
      paymentUrl: payment_url,
      reference,
      plan,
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
