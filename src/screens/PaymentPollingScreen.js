import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Alert, Button } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { paymentPollingService } from '../services/paymentPollingService';
import { subscriptionService } from '../services';
import { useAuthStore } from '../store';

const PaymentPollingScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { reference } = route.params || {};
  const { user, setUser, setSubscription } = useAuthStore((s) => ({ user: s.user, setUser: s.setUser, setSubscription: s.setSubscription }));

  const [message, setMessage] = useState('Checking payment status...');
  const [status, setStatus] = useState('pending');
  const [attempts, setAttempts] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Check if user is logged in
    if (!user) {
      console.log('⚠️ PaymentPollingScreen: No user logged in, redirecting to login');
      navigation.navigate('Login');
      return;
    }
    
    if (!reference) {
      console.log('❌ PaymentPollingScreen: No reference provided');
      Alert.alert('Missing reference', 'Payment reference is missing.', [{ 
        text: 'OK', 
        onPress: () => {
          // Try to go back, or go to login if can't
          if (navigation.canGoBack()) {
            navigation.goBack();
          } else {
            navigation.navigate('Login');
          }
        }
      }]);
      return;
    }

    let mounted = true;

    paymentPollingService.pollPaymentStatus(reference, {
      interval: 2000,
      maxAttempts: 30,
      onProgress: ({ attempt, status: svcStatus, subscriptionActive, message: m }) => {
        if (!mounted) return;
        setAttempts(attempt);
        setStatus(svcStatus || 'pending');
        setMessage(m || `Checking status (${attempt}) — ${svcStatus || 'pending'}`);
      },
      onSuccess: async (data) => {
        if (!mounted) return;
        setMessage('Payment confirmed. Activating subscription...');
        setStatus('completed');
        try {
          const activateResult = await subscriptionService.activateSubscription();
          const subscriptionObj = activateResult?.subscription || activateResult?.data || activateResult || null;
          if (subscriptionObj && subscriptionObj.id) {
            try {
              // update authenticated user and global subscription state
              setUser({ ...user, subscription_plan: subscriptionObj });
              setSubscription(subscriptionObj);
            } catch (e) {}
          }
        } catch (e) {
          // ignore activation failure
        }

        // Short delay then navigate to main listings. Use navigate instead of reset
        // to avoid issues when navigator state differs; navigation.navigate will
        // route into nested navigators when configured.
        setTimeout(() => {
          try {
            navigation.navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
          } catch (e) {
            try {
              navigation.navigate('HomeBase');
            } catch (e2) {
              // final fallback: goBack to root
              navigation.popToTop && navigation.popToTop();
            }
          }
        }, 800);
      },
      onError: (err) => {
        if (!mounted) return;
        setError(err?.message || 'Unable to verify payment.');
        setStatus('error');
        setMessage(err?.message || 'Unable to verify payment.');
      },
    });

    return () => {
      mounted = false;
    };
  }, [reference]);

  const handleRetry = () => {
    // Re-mount to re-run effect: navigate to same screen and replace
    navigation.replace('PaymentPolling', { reference });
  };

  const handleBack = () => navigation.goBack();

  return (
    <View style={styles.container}>
      {status === 'pending' && <ActivityIndicator size="large" color="#4CAF50" />}
      <Text style={styles.text}>{message}</Text>
      {status === 'error' && (
        <View style={{ marginTop: 18 }}>
          <Button title="Retry" onPress={handleRetry} />
          <View style={{ height: 8 }} />
          <Button title="Back" onPress={handleBack} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
  },
  text: {
    marginTop: 12,
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
  },
});

export default PaymentPollingScreen;
