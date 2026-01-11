import React, { useState } from 'react';
import { View, Text, Button, Alert, ActivityIndicator, StyleSheet, Linking } from 'react-native';
import api from '../services/api';

export default function PaymentTest() {
  const [loading, setLoading] = useState(false);

  const handleStartPayment = async () => {
    setLoading(true);
    try {
      // Replace '/payments/initialize' with your actual payment init endpoint
      const resp = await api.post('/payments/initialize', {
        // example payload; adapt as your API expects
        amount: 100,
        currency: 'USD',
      });

      const data = resp?.data || {};
      // common keys: `payment_url`, `url` or `checkout_url`
      const paymentUrl = data.payment_url || data.url || data.checkout_url;

      if (!paymentUrl) {
        Alert.alert('No URL', 'API did not return a payment URL. Check the response.');
        console.log('Payment init response:', data);
        setLoading(false);
        return;
      }

      const supported = await Linking.canOpenURL(paymentUrl);
      if (!supported) {
        Alert.alert('Cannot open URL', paymentUrl);
        setLoading(false);
        return;
      }

      // Open in external browser / default handler (Solution 2)
      await Linking.openURL(paymentUrl);
    } catch (err) {
      console.error('Payment init error', err);
      Alert.alert('Error', err?.message || 'Failed to start payment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Payment Gateway Test</Text>
      {loading ? (
        <ActivityIndicator size="large" />
      ) : (
        <Button title="Start Payment (open URL)" onPress={handleStartPayment} />
      )}
      <Text style={styles.note}>
        This opens the returned payment URL with Linking.openURL — no WebView required.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  title: { fontSize: 18, marginBottom: 12 },
  note: { marginTop: 12, color: '#666', textAlign: 'center' },
});
