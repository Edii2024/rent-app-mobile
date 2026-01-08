import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { MaterialIcons } from '@expo/vector-icons';
import { paymentService } from '../services';
import { useAuthStore } from '../store';
import { subscriptionService } from '../services';
import NawecUnitPreview from '../components/NawecUnitPreview';

const PaymentScreen = ({ route, navigation }) => {
  const { rentId, amount, propertyName, dueDate, period } = route.params;
  const [loading, setLoading] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState(null);
  const [paymentInProgress, setPaymentInProgress] = useState(false);
  const [paymentReference, setPaymentReference] = useState(null);
  const [paymentChannels, setPaymentChannels] = useState([]);
  const { user } = useAuthStore();
  const [subscription, setSubscription] = useState(null);
  const [planExpired, setPlanExpired] = useState(false);

  useEffect(() => {
    fetchPaymentChannels();
    loadSubscription();
  }, []);

  useEffect(() => {
    // Deep link handler (capture external browser redirects to app)
    const handleDeepLink = ({ url }) => {
      if (!url) return;
      const match = url.match(/[?&](?:payment_reference|reference)=([^&]+)/);
      if (match) setPaymentReference(decodeURIComponent(match[1]));

      if (url.includes('payment-success') || url.includes('success')) {
        onPaymentSuccess();
      } else if (url.includes('payment-cancel') || url.includes('cancel')) {
        onPaymentCancel();
      } else if (url.includes('payment-failed') || url.includes('failed')) {
        onPaymentFailed();
      }
    };

    Linking.addEventListener && Linking.addEventListener('url', handleDeepLink);
    return () => Linking.removeEventListener && Linking.removeEventListener('url', handleDeepLink);
  }, []);

  const loadSubscription = async () => {
    try {
      const data = await subscriptionService.getCurrentSubscription();
      setSubscription(data?.subscription);
      if (data?.subscription && new Date(data.subscription.end_date) < new Date()) {
        setPlanExpired(true);
      } else {
        setPlanExpired(false);
      }
    } catch (error) {
      setPlanExpired(false);
    }
  };

  const onPaymentSuccess = async () => {
    setPaymentInProgress(false);
    setPaymentUrl(null);

    if (paymentReference) {
      try {
        // If this flow is a subscription purchase, verify + activate via backend
        if (route.params?.flow === 'subscription') {
          const verify = await subscriptionService.verifySubscriptionPayment(
            paymentReference
          );

          const verified = verify?.status === 'success' || verify?.message === 'Payment verified successfully' || verify?.status === 'successful';

          if (verified) {
            // Activate subscription server-side (links subscription to payment)
            await subscriptionService.activateSubscription();

            Alert.alert('Subscription Active', 'Your subscription is now active.', [
              {
                text: 'View Properties',
                onPress: () =>
                  navigation.reset({ index: 0, routes: [{ name: 'Properties' }] }),
              },
            ]);
            return;
          }

          // If not verified, fall through and show pending UI
        }

        // Generic payment verification for rents / other flows
        const statusResponse = await paymentService.checkPaymentStatus(
          paymentReference
        );

        const isSuccess =
          statusResponse?.success ||
          statusResponse?.status === 'success' ||
          statusResponse?.local_status === 'success';

        if (isSuccess) {
          Alert.alert(
            'Payment Successful',
            `Your payment of GMD ${amount?.toLocaleString()} has been processed successfully!`,
            [
              {
                text: 'OK',
                onPress: () => navigation.navigate('MyRents'),
              },
            ]
          );
        } else {
          Alert.alert(
            'Payment Pending',
            'Your payment is pending. Please check payment history or try re-opening the checkout.',
            [
              { text: 'Check History', onPress: () => navigation.navigate('PaymentHistory') },
              { text: 'Close', style: 'cancel', onPress: () => navigation.goBack() },
            ]
          );
        }
      } catch (error) {
        Alert.alert('Success', 'Payment completed! Please check your payment history for confirmation.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
    }
  };

  const onPaymentCancel = () => {
    setPaymentInProgress(false);
    setPaymentUrl(null);
    Alert.alert('Cancelled', 'You cancelled the payment');
  };

  const onPaymentFailed = () => {
    setPaymentInProgress(false);
    setPaymentUrl(null);
    Alert.alert('Payment Failed', 'The payment could not be processed. Please try again.');
  };

  const handleWebViewNavigation = (navState) => {
    const url = (navState && (navState.url || (navState.nativeEvent && navState.nativeEvent.url))) || '';
    if (!url) return;
    const match = url.match(/[?&](?:payment_reference|reference)=([^&]+)/);
    if (match) setPaymentReference(decodeURIComponent(match[1]));

    if (url.includes('payment-success') || url.includes('success')) {
      onPaymentSuccess();
    } else if (url.includes('payment-cancel') || url.includes('cancel')) {
      onPaymentCancel();
    } else if (url.includes('payment-failed') || url.includes('failed')) {
      onPaymentFailed();
    }
  };

  const fetchPaymentChannels = async () => {
    setLoading(true);
    try {
      const response = await paymentService.getPaymentChannels();
      setPaymentChannels(response.channels || []);
    } catch (error) {
      console.error('Error fetching payment channels:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInitiatePayment = async () => {
    setLoading(true);
    setPaymentInProgress(true);

    try {
      const response = await paymentService.initiatePayment({
        rentId,
        amount,
      });

      setPaymentUrl(response?.paymentUrl || null);

      if (response?.paymentUrl) {
        // Open the payment URL in the WebView
        setPaymentInProgress(true);
      } else {
        Alert.alert('Error', 'Payment URL is not available. Please try again later.');
        setPaymentInProgress(false);
      }
    } catch (error) {
      console.error('Payment initiation error:', error);
      Alert.alert('Payment Error', 'An error occurred while initiating the payment. Please try again.');
      setPaymentInProgress(false);
    } finally {
      setLoading(false);
    }
  };

  if (paymentInProgress && paymentUrl) {
    return (
      <View style={styles.container}>
        <View style={styles.webViewHeader}>
          <TouchableOpacity
            onPress={() => {
              Alert.alert(
                'Cancel Payment',
                'Are you sure you want to cancel this payment?',
                [
                  { text: 'No', style: 'cancel' },
                  {
                    text: 'Yes',
                    onPress: () => {
                      setPaymentInProgress(false);
                      setPaymentUrl(null);
                    },
                  },
                ]
              );
            }}
          >
            <MaterialIcons name="close" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.webViewTitle}>ModemPay - Secure Payment</Text>
          <TouchableOpacity
            onPress={() => {
              // Open in external browser
              if (paymentUrl) Linking.openURL(paymentUrl).catch(() => {});
            }}
            style={{ paddingHorizontal: 8 }}
          >
            <Text style={{ color: '#1976D2' }}>Open in Browser</Text>
          </TouchableOpacity>
          <View style={styles.placeholder} />
        </View>
        <WebView
          source={{ uri: paymentUrl }}
          style={styles.webview}
          onNavigationStateChange={handleWebViewNavigation}
          startInLoadingState={true}
          renderLoading={() => (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#4CAF50" />
              <Text style={styles.loadingText}>Loading secure payment...</Text>
            </View>
          )}
        />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Rent Payment</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.content}>
        {/* NAWEC Unit Preview */}
        <NawecUnitPreview isCommercial={user?.user_type === 'landlord'} />
        <View style={styles.paymentCard}>
          <View style={styles.iconContainer}>
            <MaterialIcons name="receipt" size={40} color="#4CAF50" />
          </View>

          <Text style={styles.paymentTitle}>Payment Details</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Property</Text>
            <Text style={styles.infoValue} numberOfLines={2}>
              {propertyName}
            </Text>
          </View>

          {period && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Period</Text>
              <Text style={styles.infoValue}>{period}</Text>
            </View>
          )}

          {dueDate && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Due Date</Text>
              <Text style={styles.infoValue}>{dueDate}</Text>
            </View>
          )}

          <View style={[styles.infoRow, styles.amountRow]}>
            <Text style={styles.amountLabel}>Amount Due</Text>
            <Text style={styles.amountValue}>
              GMD {amount?.toLocaleString()}
            </Text>
          </View>

          <View style={styles.divider} />

          <Text style={styles.paymentMethodTitle}>Payment Methods</Text>

          {paymentChannels.length > 0 ? (
            <View style={styles.channelsInfo}>
              {paymentChannels.map((channel, index) => (
                <View key={index} style={styles.channelItem}>
                  <MaterialIcons
                    name={channel.icon || 'payment'}
                    size={20}
                    color="#4CAF50"
                  />
                  <View style={styles.channelTextContainer}>
                    <Text style={styles.channelName}>{channel.name}</Text>
                    <Text style={styles.channelDesc}>{channel.description}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.paymentMethodInfo}>
              <Text style={styles.paymentMethodDesc}>
                ✓ Card payments (Visa, Mastercard, Verve){'\n'}
                ✓ Mobile Money (QMoney, Africell, Comium){'\n'}
                ✓ Bank Transfer
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.paymentMethodButton}
            onPress={handleInitiatePayment}
            disabled={loading}
          >
            <View style={styles.paymentMethodIcon}>
              <MaterialIcons name="credit-card" size={24} color="#4CAF50" />
            </View>
            <View style={styles.paymentMethodInfo}>
              <Text style={styles.paymentMethodName}>ModemPay</Text>
              <Text style={styles.paymentMethodDesc}>
                Secure payment gateway for Gambia
              </Text>
            </View>
            <MaterialIcons name="arrow-forward" size={20} color="#999" />
          </TouchableOpacity>

          <View style={styles.infoMessage}>
            <MaterialIcons name="info" size={18} color="#1976D2" />
            <Text style={styles.infoMessageText}>
              You will be redirected to ModemPay to complete your payment securely
            </Text>
          </View>

          <Text style={styles.terms}>
            By proceeding, you agree to our payment terms and conditions. Your
            payment information is encrypted and secure.
          </Text>
        </View>

        <View style={styles.helpSection}>
          <Text style={styles.helpTitle}>Need Help?</Text>
          <TouchableOpacity style={styles.helpButton}>
            <MaterialIcons name="help-outline" size={20} color="#4CAF50" />
            <Text style={styles.helpButtonText}>Contact Support</Text>
          </TouchableOpacity>
        </View>
      </View>

      {planExpired && (
        <View style={{ backgroundColor: '#FFEBEE', padding: 12, borderRadius: 8, margin: 16 }}>
          <Text style={{ color: '#C62828', fontWeight: 'bold' }}>Your subscription plan has expired. Please renew to continue making payments.</Text>
        </View>
      )}

      <View style={styles.actionContainer}>
        <TouchableOpacity
          style={[styles.payButton, loading && styles.payButtonDisabled]}
          onPress={handleInitiatePayment}
          disabled={loading || planExpired}
        >
          {loading ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <>
              <MaterialIcons name="payment" size={20} color="white" />
              <Text style={styles.payButtonText}>Pay with ModemPay</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => navigation.goBack()}
          disabled={loading}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: 'white',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  placeholder: {
    width: 24,
  },
  webViewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  webViewTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  webview: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  paymentCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F1F8F4',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 16,
  },
  paymentTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 20,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  amountRow: {
    paddingBottom: 20,
    borderBottomWidth: 0,
    marginBottom: 0,
  },
  infoLabel: {
    fontSize: 13,
    color: '#666',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '500',
    color: '#333',
  },
  amountLabel: {
    fontSize: 14,
    color: '#666',
  },
  amountValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  divider: {
    height: 1,
    backgroundColor: '#eee',
    marginVertical: 16,
  },
  paymentMethodTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  channelsInfo: {
    marginBottom: 16,
  },
  channelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#f9f9f9',
    borderRadius: 6,
    marginBottom: 8,
  },
  channelTextContainer: {
    flex: 1,
    marginLeft: 10,
  },
  channelName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },
  channelDesc: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
  },
  paymentMethodButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 12,
    marginBottom: 16,
  },
  paymentMethodIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  paymentMethodInfo: {
    flex: 1,
  },
  paymentMethodName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  paymentMethodDesc: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#666',
  },
  infoMessage: {
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    marginBottom: 16,
  },
  infoMessageText: {
    fontSize: 12,
    color: '#1565C0',
    marginLeft: 8,
    flex: 1,
    lineHeight: 16,
  },
  terms: {
    fontSize: 11,
    color: '#999',
    lineHeight: 16,
  },
  helpSection: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  helpTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  helpButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 8,
  },
  helpButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#4CAF50',
    marginLeft: 8,
  },
  actionContainer: {
    padding: 16,
    paddingBottom: 24,
  },
  payButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  payButtonDisabled: {
    opacity: 0.6,
  },
  payButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default PaymentScreen;
