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
  const [isTimeout, setIsTimeout] = useState(false);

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
      // maxAttempts defaults to 90 (3 minutes) in service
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
        const errMsg = err?.message || 'Unable to verify payment.';
        const isTimeoutErr = errMsg.toLowerCase().includes('timeout');
        
        setError(errMsg);
        setStatus('error');
        setIsTimeout(isTimeoutErr);
        
        if (isTimeoutErr) {
          setMessage('Payment verification is taking longer than expected. This usually means the payment is still being processed. You can check the status manually or go back and check your payment history later.');
        } else {
          setMessage(errMsg);
        }
      },
    });

    return () => {
      mounted = false;
    };
  }, [reference]);

  const handleRetry = () => {
    // Reset states before retrying
    setError(null);
    setStatus('pending');
    setIsTimeout(false);
    setMessage('Checking payment status...');
    setAttempts(0);
    // Re-mount to re-run effect: navigate to same screen and replace
    navigation.replace('PaymentPolling', { reference });
  };

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      // Navigate to main screen if can't go back
      try {
        navigation.navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
      } catch (e) {
        navigation.navigate('HomeBase');
      }
    }
  };

  const handleViewHistory = () => {
    try {
      navigation.navigate('PaymentHistory');
    } catch (e) {
      console.log('Could not navigate to PaymentHistory', e);
      handleBack();
    }
  };

  return (
    <View style={styles.container}>
      {status === 'pending' && <ActivityIndicator size="large" color="#4CAF50" />}
      <Text style={styles.text}>{message}</Text>
      {attempts > 0 && status === 'pending' && (
        <Text style={styles.attemptsText}>Attempt {attempts} / 90</Text>
      )}
      {status === 'error' && (
        <View style={styles.buttonContainer}>
          <Button 
            title={isTimeout ? "Check Status Again" : "Retry"} 
            onPress={handleRetry} 
            color="#4CAF50"
          />
          <View style={{ height: 12 }} />
          {isTimeout && (
            <>
              <Button 
                title="View Payment History" 
                onPress={handleViewHistory}
                color="#2196F3" 
              />
              <View style={{ height: 12 }} />
            </>
          )}
          <Button 
            title={isTimeout ? "Go Back" : "Back"} 
            onPress={handleBack}
            color="#666" 
          />
          {isTimeout && (
            <Text style={styles.helpText}>
              💡 Tip: If you completed the payment in your wallet, check your Payment History. The status will update automatically when the payment is confirmed.
            </Text>
          )}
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
    paddingHorizontal: 20,
  },
  attemptsText: {
    marginTop: 8,
    fontSize: 14,
    color: '#666',
  },
  buttonContainer: {
    marginTop: 24,
    width: '100%',
    paddingHorizontal: 40,
  },
  helpText: {
    marginTop: 20,
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default PaymentPollingScreen;
