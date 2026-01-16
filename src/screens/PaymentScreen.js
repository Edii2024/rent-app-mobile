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
  Platform,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { WebView } from 'react-native-webview';
import openUrlWithFallback from '../utils/openUrlWithFallback';
import { MaterialIcons } from '@expo/vector-icons';
import { paymentService, rentService } from '../services';
import { useAuthStore } from '../store';
// subscriptionService disabled; using local stub
const subscriptionService = {
  getPlans: async () => [],
  initiateSubscriptionPayment: async () => ({ success: false }),
  getCurrentSubscription: async () => ({ subscription: null }),
  verifySubscriptionPayment: async () => ({ success: false }),
  activateSubscription: async () => ({}),
};
import NawecUnitPreview from '../components/NawecUnitPreview';
import { navigate, isReadyRef } from '../navigation/NavigationService';

const PaymentScreen = ({ route, navigation }) => {
  const { rentId, propertyId, amount, propertyName, dueDate, period } = route.params || {};
  const [loading, setLoading] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState(null);
  const [paymentInProgress, setPaymentInProgress] = useState(false);
  const [paymentReference, setPaymentReference] = useState(null);
  const [paymentChannels, setPaymentChannels] = useState([]);
  const [webviewLoading, setWebviewLoading] = useState(false);
  const { user } = useAuthStore();
  const [subscription, setSubscription] = useState(null);
  const [planExpired, setPlanExpired] = useState(false);
  const [plans, setPlans] = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [loadingPlans, setLoadingPlans] = useState(false);

  useEffect(() => {
    fetchPaymentChannels();
    loadSubscription();
    // If this screen is used for subscription flow, load plans
    if (route.params?.flow === 'subscription') fetchPlans();
    // If a paymentUrl (or debugPaymentUrl) is provided via navigation params, open it in the WebView
    const incomingDebugUrl = route.params?.debugPaymentUrl || route.params?.paymentUrl;
    if (incomingDebugUrl) {
      setPaymentUrl(incomingDebugUrl);
      setPaymentInProgress(true);
      if (route.params?.reference) setPaymentReference(route.params.reference);
    }
  }, []);

  const fetchPlans = async () => {
    setLoadingPlans(true);
    try {
      const resp = await subscriptionService.getPlans();
      setPlans(resp.plans || []);
    } catch (e) {
      console.warn('Failed to load plans', e);
      setPlans([]);
    } finally {
      setLoadingPlans(false);
    }
  };

  const handleSelectPlan = async (plan) => {
    if (isInitiatingRef.current) return;
    isInitiatingRef.current = true;
    setIsInitiating(true);
    setLoading(true);
    setSelectedPlan(plan);

    try {
      let popup = null;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        try { popup = window.open('about:blank'); } catch (e) { popup = null; }
      }

      const response = await subscriptionService.initiateSubscriptionPayment({
        plan_id: plan.id,
        payment_method: 'modempay',
        phone: user?.phone || '',
        amount: plan?.price ?? 0,
      });

      const paymentUrlVal = response.payment_url || response.payment_link || response.data?.payment_link || response.data?.payment_url;
      const reference = response.reference || response.data?.reference || response.data?.reference_id || response.data?.metadata?.reference;

      if (paymentUrlVal) {
        try {
          if (Platform.OS === 'web' && popup) {
            try { popup.location.href = paymentUrlVal; } catch (inner) { window.open(paymentUrlVal, '_blank'); }
          } else if (Platform.OS === 'web') {
            await openUrlWithFallback(paymentUrlVal);
          } // native: don't open external browser, open in-app WebView instead
        } catch (e) {
          console.warn('Failed to open payment URL for subscription (select)', e);
        }

        navigation.navigate('PaymentWebView', {
          paymentUrl: paymentUrlVal,
          reference,
          planId: plan.id,
          flow: 'subscription',
          openedByApp: Platform.OS === 'web',
        });

        setPaymentInProgress(false);
        setLoading(false);
        return;
      }

      Alert.alert('Error', 'Payment URL is not available. Please try again later.');
    } catch (e) {
      console.error('Subscription initiation failed (select)', e);
      Alert.alert('Subscription Error', 'Unable to start subscription payment.');
    } finally {
      isInitiatingRef.current = false;
      setIsInitiating(false);
      setLoading(false);
    }
  };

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

  // Safe navigation: attempt to navigate using current navigator, otherwise walk up parents
  const safeNavigate = (nav, target) => {
    try {
      let cursor = nav;
      while (cursor) {
        try {
          const state = cursor.getState && cursor.getState();
          const names = state?.routeNames;
          if (Array.isArray(names) && names.includes(target)) {
            cursor.navigate(target);
            return;
          }
        } catch (e) {
          // ignore and try parent
        }
        cursor = cursor.getParent && cursor.getParent();
      }
    } catch (e) {
      // fallback
    }
    try { navigation.navigate(target); } catch (e) { /* swallow */ }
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
                onPress: () => {
                  try { navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } }); }
                  catch (e) { try { navigation.navigate('HomeBase'); } catch (e2) { navigation.popToTop && navigation.popToTop(); } }
                },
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
                onPress: () => safeNavigate(navigation, 'MyRents'),
              },
            ]
          );
        } else {
          Alert.alert(
            'Payment Pending',
            'Your payment is pending. Please check payment history or try re-opening the checkout.',
            [
              { text: 'Check History', onPress: () => safeNavigate(navigation, 'PaymentHistory') },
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

    // Detect ModemPay-style success redirects: status=completed and transaction_id
    try {
      const statusMatch = url.match(/[?&]status=([^&]+)/);
      const txMatch = url.match(/[?&](?:transaction_id|transaction)=([^&]+)/);
      const status = statusMatch ? decodeURIComponent(statusMatch[1]) : null;
      const txId = txMatch ? decodeURIComponent(txMatch[1]) : null;

      if (status && status.toLowerCase() === 'completed' && txId) {
        // Treat as success: attempt verification with backend using transaction id
        (async () => {
              try {
                setPaymentInProgress(false);
                setPaymentUrl(null);
                // Try verification; subscriptionService should accept transaction id or reference
                const verify = await subscriptionService.verifySubscriptionPayment(txId);
                const verified = verify?.status === 'success' || verify?.message === 'Payment verified successfully' || verify?.status === 'successful' || verify?.success === true;
                if (verified) {
                  // Activate and navigate to properties
                  try { await subscriptionService.activateSubscription(); } catch (e) { /* ignore */ }
                  try { navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } }); return; }
                  catch (e) { try { navigation.navigate('HomeBase'); return; } catch (e2) { navigation.popToTop && navigation.popToTop(); return; } }
                }

            // If verification failed, fall back to generic handler
            onPaymentFailed();
          } catch (e) {
            console.warn('Verification attempt failed for tx:', txId, e);
            onPaymentFailed();
          }
        })();
        return;
      }
    } catch (e) {
      // ignore parsing errors and continue
    }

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

  const isInitiatingRef = React.useRef(false);
  const [isInitiating, setIsInitiating] = useState(false);

  const handleInitiatePayment = async () => {
    if (isInitiatingRef.current) return;
    isInitiatingRef.current = true;
    setIsInitiating(true);
    setLoading(true);
    setPaymentInProgress(true);

    try {
      // If this is a subscription flow (selectedPlan present or route param), initiate subscription payment
      const isSubscriptionFlow = route.params?.flow === 'subscription' || !!selectedPlan;

      if (isSubscriptionFlow) {
        // Use selectedPlan if present, otherwise ask user to pick one
        if (!selectedPlan) {
          Alert.alert('Select a plan', 'Please select a subscription plan first');
          setPaymentInProgress(false);
          setLoading(false);
          isInitiatingRef.current = false;
          setIsInitiating(false);
          return;
        }

        try {
          // Prepare popup for web to avoid popup blocking
          let popup = null;
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            try { popup = window.open('about:blank'); } catch (e) { popup = null; }
          }

          const response = await subscriptionService.initiateSubscriptionPayment({
            plan_id: selectedPlan.id,
            payment_method: 'modempay',
            phone: user?.phone || '',
            amount: selectedPlan?.price ?? 0,
          });

          const paymentUrlVal = response.payment_url || response.payment_link || response.data?.payment_link || response.data?.payment_url;
          const reference = response.reference || response.data?.reference || response.data?.reference_id || response.data?.metadata?.reference;

          if (paymentUrlVal) {
            try {
              if (Platform.OS === 'web' && popup) {
                try { popup.location.href = paymentUrlVal; } catch (inner) { window.open(paymentUrlVal, '_blank'); }
              } else {
                await openUrlWithFallback(paymentUrlVal);
              }
            } catch (e) {
              console.warn('Failed to open payment URL for subscription', e);
            }

            // Navigate to subscription payment WebView screen
            navigation.navigate('PaymentWebView', {
              paymentUrl: paymentUrlVal,
              reference,
              planId: selectedPlan.id,
              flow: 'subscription',
              openedByApp: Platform.OS === 'web',
            });
            setPaymentInProgress(false);
            setLoading(false);
            return;
          }
        } catch (e) {
          console.error('Subscription initiation failed', e);
          Alert.alert('Subscription Error', 'Unable to start subscription payment.');
          setPaymentInProgress(false);
          setLoading(false);
          return;
        }
      }

      // If no rentId provided, try to resolve a tenant rent for this property
      let effectiveRentId = rentId ?? null;
      if (!effectiveRentId && propertyId) {
        try {
          const rentsResp = await rentService.getTenantRents({ property_id: propertyId });
          // Support multiple possible response shapes
          const rentsList = rentsResp?.data ?? rentsResp?.data?.data ?? rentsResp?.rents ?? rentsResp;
          if (Array.isArray(rentsList) && rentsList.length > 0) {
            effectiveRentId = rentsList[0].id;
          }
        } catch (e) {
          console.warn('Failed to resolve rent by property:', e);
        }
      }

      // If still no rent ID, try to auto-create a rent record
      if (!effectiveRentId && propertyId && amount && dueDate) {
        try {
          console.log('🔧 No rent record found, attempting to create one...');
          
          // Calculate period dates (default to current month if not provided)
          const now = new Date();
          const periodStartDate = period?.split(' - ')[0] 
            ? new Date(period.split(' - ')[0])
            : new Date(now.getFullYear(), now.getMonth(), 1);
          
          const periodEndDate = period?.split(' - ')[1]
            ? new Date(period.split(' - ')[1])
            : new Date(now.getFullYear(), now.getMonth() + 1, 0);

          const rentData = {
            property_id: propertyId,
            tenant_id: user?.id,
            amount: amount,
            due_date: dueDate,
            period_start: periodStartDate.toISOString().split('T')[0],
            period_end: periodEndDate.toISOString().split('T')[0],
            late_fee: 0,
            notes: 'Auto-created during payment initiation',
          };

          console.log('📝 Creating rent record with data:', rentData);
          const createResp = await rentService.createRent(rentData);
          
          if (createResp?.data?.id) {
            effectiveRentId = createResp.data.id;
            console.log('✅ Successfully created rent record:', effectiveRentId);
          } else if (createResp?.id) {
            effectiveRentId = createResp.id;
            console.log('✅ Successfully created rent record:', effectiveRentId);
          }
        } catch (e) {
          console.error('❌ Failed to auto-create rent record:', e);
          Alert.alert(
            'Cannot Create Rent', 
            'Unable to create a rent record for this property. Please create a rent record first from the Rents screen.',
            [
              { text: 'Go to Rents', onPress: () => navigation.navigate('MyRents') },
              { text: 'Cancel', style: 'cancel' }
            ]
          );
          setPaymentInProgress(false);
          setLoading(false);
          return;
        }
      }

      if (!effectiveRentId) {
        Alert.alert(
          'No Rent Record', 
          'Unable to find or create a rent record for this property. Please create a rent record first from the Rents screen.',
          [
            { text: 'Go to Rents', onPress: () => navigation.navigate('MyRents') },
            { text: 'Cancel', style: 'cancel' }
          ]
        );
        setPaymentInProgress(false);
        setLoading(false);
        return;
      }

      // Verify the rent belongs to the current tenant before initiating payment.
      // `GET /rents/{id}` is not tenant-scoped on the API, so use the tenant-scoped
      // list endpoint and ensure the resolved rent id appears there.
      try {
        const tenantRentsResp = await rentService.getTenantRents({ property_id: propertyId, per_page: 100 });
        const rentsList = tenantRentsResp?.data ?? tenantRentsResp?.data?.data ?? tenantRentsResp?.rents ?? tenantRentsResp;
        const found = Array.isArray(rentsList) && rentsList.find(r => Number(r.id) === Number(effectiveRentId));

        if (!found) {
          // If not found in tenant rents, the rent either doesn't exist or isn't owned by this user.
          console.warn('Resolved rent id is not in tenant rents:', effectiveRentId);
          Alert.alert('Invalid Rent', 'The rent record could not be found or you do not have access to it. Please check your rents and try again.');
          setPaymentInProgress(false);
          setLoading(false);
          return;
        }
      } catch (e) {
        console.warn('Error verifying tenant rents for rent id:', effectiveRentId, e);
        Alert.alert('Invalid Rent', 'The rent record could not be verified. Please check your rents and try again.');
        setPaymentInProgress(false);
        setLoading(false);
        return;
      }

      // Call service with resolved rent id
      const debugPayload = { rent_id: effectiveRentId, amount };
      console.warn('Initiating payment with payload:', debugPayload);
      const response = await paymentService.initiatePayment(effectiveRentId, amount, null);

      // Normalize possible response shapes
      const paymentUrlVal =
        response?.payment_url ||
        response?.paymentUrl ||
        response?.payment_link ||
        response?.paymentLink ||
        response?.data?.payment_url ||
        response?.data?.payment_link ||
        null;

      setPaymentUrl(paymentUrlVal);
      if (response?.reference || response?.payment_reference || response?.data?.reference) {
        setPaymentReference(response.reference || response.payment_reference || response.data?.reference);
      }

      console.log('🔍 Payment initiation response:', {
        hasPaymentUrl: !!paymentUrlVal,
        paymentUrl: paymentUrlVal,
        reference: response?.reference || response?.payment_reference || response?.data?.reference,
        rentId: effectiveRentId,
        fullResponse: response,
      });

      if (paymentUrlVal) {
        // Navigate to PaymentWebView for both web and native (don't open external browser)
        const reference = response?.reference || response?.payment_reference || response?.data?.reference;
        
        try {
          // For web, optionally try to open in popup first
          let popup = null;
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            try { popup = window.open('about:blank'); } catch (e) { popup = null; }
          }
          
          if (Platform.OS === 'web' && popup) {
            try { 
              popup.location.href = paymentUrlVal; 
            } catch (inner) { 
              window.open(paymentUrlVal, '_blank'); 
            }
          }
        } catch (e) {
          console.warn('Failed to open payment URL in popup', e);
        }

        // Navigate to WebView screen for consistent flow (same as subscription)
        navigation.navigate('PaymentWebView', {
          paymentUrl: paymentUrlVal,
          reference: reference,
          rentId: effectiveRentId,
          flow: 'rent',
          openedByApp: Platform.OS === 'web',
        });
        
        setPaymentInProgress(false);
        setLoading(false);
      } else {
        Alert.alert('Error', 'Payment URL is not available. Please try again later.');
        setPaymentInProgress(false);
      }
    } catch (error) {
      console.error('Payment initiation error:', error);
      const status = error?.response?.status;
      if (status === 404) {
        Alert.alert('Rent Not Found', 'The rent record was not found or you do not have access to it.', [
          { text: 'Refresh Rents', onPress: () => safeNavigate(navigation, 'MyRents') },
          { text: 'Contact Support', onPress: () => Linking.openURL('mailto:support@example.com') },
          { text: 'OK', style: 'cancel' },
        ]);
      } else if (status === 429) {
        const ra = error.response.headers?.['retry-after'];
        const waitSec = ra ? parseInt(ra, 10) : null;
        const waitMsg = waitSec ? `Please wait ${waitSec} seconds and try again.` : 'Too many attempts. Please wait and try again later.';
        Alert.alert('Too Many Attempts', waitMsg, [
          {
            text: 'Retry',
            onPress: () => {
              const ms = waitSec ? waitSec * 1000 : 5000;
              setTimeout(() => {
                // allow retry
                handleInitiatePayment();
              }, ms);
            },
          },
          { text: 'Cancel', style: 'cancel' },
        ]);
      } else if (status === 422) {
        const msg = error.response?.data?.message || 'Validation error occurred';
        const details = error.response?.data?.errors;
        const detailMsg = details ? Object.values(details).flat().join('\n') : null;
        Alert.alert('Payment Error', detailMsg ? `${msg}\n\n${detailMsg}` : msg);
      } else {
        Alert.alert('Payment Error', 'An error occurred while initiating the payment. Please try again.');
      }
      setPaymentInProgress(false);
    } finally {
      isInitiatingRef.current = false;
      setIsInitiating(false);
      setLoading(false);
    }
  };
  if (paymentInProgress && paymentUrl && Platform.OS === 'web') {
    // For web, open in a new tab/window and show a redirecting UI
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.verifyingText}>Redirecting to payment...</Text>
        {typeof window !== 'undefined' && (window.open(paymentUrl, '_blank') || WebBrowser.openBrowserAsync(paymentUrl))}
      </View>
    );
  }

  // On native platforms show an embedded WebView for checkout
  if (paymentInProgress && paymentUrl && Platform.OS !== 'web') {
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.webViewHeader}>
          <TouchableOpacity onPress={() => { setPaymentInProgress(false); setPaymentUrl(null); }}>
            <MaterialIcons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.webViewTitle}>Checkout</Text>
          <View style={styles.placeholder} />
        </View>
        {webviewLoading && (
          <View style={[styles.center, { padding: 12 }]}>
            <ActivityIndicator size="large" color="#4CAF50" />
            <Text style={styles.loadingText}>Opening payment page...</Text>
          </View>
        )}
        <WebView
          source={{ uri: paymentUrl }}
          onNavigationStateChange={handleWebViewNavigation}
          onLoadStart={() => setWebviewLoading(true)}
          onLoadEnd={() => setWebviewLoading(false)}
          startInLoadingState
          style={styles.webview}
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

          {/* Subscription Plans (only shown for subscription flow) */}
          {route.params?.flow === 'subscription' && (
            <View style={{ marginBottom: 16 }}>
              <Text style={[styles.paymentMethodTitle, { marginBottom: 8 }]}>Choose a Plan</Text>
              {loadingPlans ? (
                <ActivityIndicator size="small" color="#4CAF50" />
              ) : (
                plans.map((plan) => (
                  <TouchableOpacity
                    key={plan.id}
                    style={[
                      styles.planRow,
                      selectedPlan?.id === plan.id && styles.planRowSelected,
                    ]}
                    onPress={() => handleSelectPlan(plan)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '600', color: '#333' }}>{plan.name}</Text>
                      <Text style={{ color: '#666', fontSize: 12 }}>{plan.description}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontWeight: '700', color: '#4CAF50' }}>GMD {plan.price}</Text>
                      <Text style={{ color: '#999', fontSize: 11 }}>{plan.billing_period}</Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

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
            disabled={loading || isInitiating}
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
          style={[styles.payButton, (loading || isInitiating) && styles.payButtonDisabled]}
          onPress={handleInitiatePayment}
          disabled={loading || planExpired || isInitiating}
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
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#eee',
    backgroundColor: '#fff',
    marginBottom: 8,
  },
  planRowSelected: {
    borderColor: '#4CAF50',
    backgroundColor: '#E8F5E9',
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
