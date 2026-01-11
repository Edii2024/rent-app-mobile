import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import subscriptionService from '../services/subscriptionService';
import api from '../services/api';

const PaymentSuccessScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { transactionId, subscriptionId } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [verificationComplete, setVerificationComplete] = useState(false);

  useEffect(() => {
    verifyPaymentAndSubscription();
  }, []);

  const verifyPaymentAndSubscription = async () => {
    try {
      setLoading(true);
      const verifyResponse = await api.post('/payments/verify', {
        transaction_id: transactionId,
        subscription_id: subscriptionId,
      });

      if (!verifyResponse.data.success) {
        throw new Error('Payment verification failed');
      }

      await pollSubscriptionStatus();
    } catch (error) {
      Alert.alert(
        'Verification Failed',
        'We received your payment but encountered an issue. Please contact support.',
        [
          { text: 'Check Status', onPress: () => navigation.navigate('SubscriptionStatus') },
          { text: 'Go to Properties', style: 'cancel', onPress: () => navigation.navigate('Properties') },
        ]
      );
    } finally {
      setLoading(false);
    }
  };

  const pollSubscriptionStatus = async () => {
    let attempts = 0;
    const maxAttempts = 10;

    const poll = async () => {
      attempts++;
      try {
        const statusResult = await subscriptionService.checkStatus();
        if (statusResult.success && statusResult.data.has_active_subscription) {
          setVerificationComplete(true);
          Alert.alert('Success!', 'Your subscription is now active. You can now access all properties.', [
            { text: 'Browse Properties', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'Properties' }] }) },
          ]);
          return;
        }

        if (attempts >= maxAttempts) {
          throw new Error('Subscription activation timeout');
        }

        setTimeout(poll, 2000);
      } catch (error) {
        throw error;
      }
    };

    await poll();
  };

  const handleManualCheck = async () => {
    try {
      setLoading(true);
      await pollSubscriptionStatus();
    } catch (error) {
      Alert.alert('Error', 'Please wait a moment and try again.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Activating your subscription...</Text>
        <Text style={styles.subText}>This may take a few moments</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.successIcon}>✅</Text>
      <Text style={styles.title}>Payment Successful!</Text>
      <Text style={styles.message}>{verificationComplete ? 'Your subscription is now active!' : "We're activating your subscription..."}</Text>

      {!verificationComplete && (
        <View style={styles.verificationSection}>
          <Text style={styles.infoText}>Sometimes activation takes a few minutes.</Text>
          <TouchableOpacity style={styles.checkButton} onPress={handleManualCheck}>
            <Text style={styles.checkButtonText}>Check Status Now</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={styles.propertiesButton} onPress={() => navigation.navigate('Properties')}>
        <Text style={styles.propertiesButtonText}>Go to Properties</Text>
      </TouchableOpacity>

      <Text style={styles.transactionId}>Transaction ID: {transactionId || 'N/A'}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: '#f8fff8' },
  successIcon: { fontSize: 60, marginBottom: 20 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#4CAF50', marginBottom: 10, textAlign: 'center' },
  message: { fontSize: 18, color: '#333', marginBottom: 30, textAlign: 'center' },
  loadingText: { fontSize: 16, color: '#666', marginTop: 20, marginBottom: 5 },
  subText: { fontSize: 14, color: '#999' },
  verificationSection: { backgroundColor: '#f0f8ff', padding: 20, borderRadius: 10, marginVertical: 20, alignItems: 'center', width: '100%' },
  infoText: { fontSize: 14, color: '#666', marginBottom: 15, textAlign: 'center' },
  checkButton: { backgroundColor: '#2196F3', paddingVertical: 12, paddingHorizontal: 25, borderRadius: 8 },
  checkButtonText: { color: 'white', fontWeight: '600', fontSize: 16 },
  propertiesButton: { backgroundColor: '#4CAF50', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 10, marginTop: 20, marginBottom: 30 },
  propertiesButtonText: { color: 'white', fontWeight: 'bold', fontSize: 18 },
  transactionId: { fontSize: 12, color: '#888', marginTop: 10, fontFamily: 'monospace' },
});

export default PaymentSuccessScreen;
