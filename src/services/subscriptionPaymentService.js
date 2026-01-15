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
      console.log('🚀 initiatePayment: sending request', { planId, paymentMethod, phone });
      
      const response = await api.post('/subscription-payments/initiate', {
        plan_id: planId,
        payment_method: paymentMethod,
        phone,
        notes,
      });

      console.log('📦 initiatePayment: raw response', JSON.stringify(response.data, null, 2));

      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      console.error('❌ initiatePayment: error', error.response?.data || error.message);
      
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
    console.log('🚀 processModemPayPayment: starting', { planId, phone });
    
    // Step 1: Initiate payment
    const initResult = await this.initiatePayment(planId, 'modempay', phone);
    
    console.log('📦 processModemPayPayment: initResult', {
      success: initResult.success,
      alreadyPaid: initResult.alreadyPaid,
      hasData: !!initResult.data
    });

    // Handle backend indicating an existing active subscription even when returned as 200
    if (!initResult.success) {
      if (initResult.alreadyPaid) {
        console.log('✅ Already subscribed');
        return {
          success: false,
          alreadyPaid: true,
          message: initResult.message,
          subscription: initResult.subscription || null,
        };
      }

      console.log('❌ Init failed:', initResult.error);
      return initResult;
    }

    // Some backend responses may return 200 with an 'already_subscribed' flag
    const respData = initResult.data || {};
    if (respData.already_subscribed || respData.already_paid || (respData.subscription && respData.subscription.status === 'active')) {
      console.log('✅ Already subscribed (from 200 response)');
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

    console.log('� Detailed extraction debug:', {
      'respData keys': Object.keys(respData),
      'payment keys': Object.keys(payment),
      'payment.reference': payment.reference,
      'payment.payment_reference': payment.payment_reference,
      'respData.reference': respData.reference,
      'finalReference': reference
    });

    console.log('💳 Payment details extracted:', {
      hasPaymentUrl: !!payment_url,
      reference,
      hasPlan: !!plan,
      paymentUrl: payment_url?.substring(0, 50) + '...'
    });

    if (!reference) {
      console.error('❌ CRITICAL: Payment reference is missing from backend response!');
      console.error('Full payment object:', JSON.stringify(payment, null, 2));
      console.error('Full respData object:', JSON.stringify(respData, null, 2));
      
      // In development, generate a mock reference
      if (__DEV__) {
        const mockRef = `DEV-MOCK-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
        console.log('🔧 DEV MODE: Generated mock payment reference:', mockRef);
        return {
          success: true,
          paymentUrl: payment_url,
          reference: mockRef,
          plan,
          message: 'DEV MODE: Using mock payment reference',
        };
      }
      
      // In production, fail if no reference
      return {
        success: false,
        error: 'Payment reference missing from backend response. Please try again or contact support.',
      };
    }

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
    console.log('🔄 handleModemPayReturn: verifying payment', { reference });
    
    if (!reference) {
      console.error('❌ handleModemPayReturn: reference is null/undefined!');
      return {
        success: false,
        error: 'Payment reference is required for verification',
      };
    }
    
    // Step 1: Verify payment
    const verifyResult = await this.verifyPayment(reference);

    console.log('📋 handleModemPayReturn: verifyResult', {
      success: verifyResult.success,
      status: verifyResult.payment?.status
    });

    if (!verifyResult.success) {
      console.error('❌ Verification failed:', verifyResult.error);
      return verifyResult;
    }

    if (verifyResult.payment.status !== 'completed') {
      console.warn('⚠️ Payment not completed:', verifyResult.payment.status);
      return {
        success: false,
        error: 'Payment was not completed successfully',
      };
    }

    // Step 2: Activate subscription
    console.log('✅ Payment verified, activating subscription...');
    return this.activateSubscription();
  }
}

export default new SubscriptionPaymentService();
