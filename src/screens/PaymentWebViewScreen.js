import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Alert,
  BackHandler,
  Text,
} from 'react-native';
import WebView from 'react-native-webview';
import { useNavigation, useRoute } from '@react-navigation/native';
import { subscriptionService } from '../services';
import api from '../services/api';
import { Linking } from 'react-native';
import { useAuthStore } from '../store';
import { navigate, isReadyRef } from '../navigation/NavigationService';

const PaymentWebViewScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const webViewRef = useRef(null);

  const { user, setUser } = useAuthStore((state) => ({ user: state.user, setUser: state.setUser }));

  const { paymentUrl, paymentId, reference: routeReference, planId } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState(null);
  const [verificationMessage, setVerificationMessage] = useState('');

  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      return false;
    });

    return () => backHandler.remove();
  }, [canGoBack]);

  const handleNavigationStateChange = (navState) => {
    const { url, canGoBack: canGoBackState } = navState;
    setCanGoBack(canGoBackState);

    console.log('WebView navigating to:', url);

      if (
      url.includes('/payments/success') ||
      url.includes('/payment/success') ||
      url.includes('payment_status=success') ||
      url.includes('checkout/success') ||
      url.includes('completed=true') ||
      url.includes('transaction_id=')
    ) {
      // Extract transaction/reference from URL if backend-provided reference is missing
      let foundRef = routeReference;
      try {
        const parsed = new URL(url);
        const q = parsed.searchParams;
        foundRef = foundRef || q.get('transaction_id') || q.get('reference') || q.get('payment_reference') || q.get('tx');
      } catch (e) {
        // fallback simple parse
        const m = url.match(/transaction_id=([^&]+)/) || url.match(/reference=([^&]+)/);
        if (m && m[1]) foundRef = decodeURIComponent(m[1]);
      }

      // Navigate to polling screen to verify server-side status instead of relying on deep-links
      try {
        navigation.navigate('PaymentPolling', { reference: foundRef });
      } catch (e) {
        // fallback to immediate verification if navigation fails
        verifyPayment(foundRef);
      }
    }

    if (
      url.includes('/payments/failed') ||
      url.includes('payment_status=failed') ||
      url.includes('canceled=true')
    ) {
      Alert.alert('Payment Cancelled', 'Your payment was cancelled. You can try again.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    }
  };

  const handleShouldStartLoad = (event) => {
    const { url } = event;
    console.debug('[WebView] handleShouldStartLoad url=', url);

    // Allow normal http(s) navigation
    if (url.startsWith('http://') || url.startsWith('https://')) return true;

    // Intercept app-scheme redirects (rentapp://payment/success etc.)
    if (url.includes('payment/success') || url.includes('payments/success') || url.includes('transaction_id=')) {
      // Extract reference and verify, then prevent WebView from opening external scheme
      let foundRef = routeReference;
      try {
        const parsed = new URL(url);
        const q = parsed.searchParams;
        foundRef = foundRef || q.get('transaction_id') || q.get('reference') || q.get('payment_reference') || q.get('tx');
      } catch (e) {
        const m = url.match(/transaction_id=([^&]+)/) || url.match(/reference=([^&]+)/);
        if (m && m[1]) foundRef = decodeURIComponent(m[1]);
      }

      console.debug('[WebView] intercepted success URL, reference=', foundRef);
      try {
        navigation.navigate('PaymentPolling', { reference: foundRef });
      } catch (e) {
        console.debug('[WebView] navigation to PaymentPolling failed, falling back to verifyPayment', e);
        verifyPayment(foundRef);
      }
      return false;
    }

    // For other non-http schemes, try to open externally but prevent WebView from navigating
    console.debug('[WebView] non-http scheme attempted:', url);
    Linking.canOpenURL(url)
      .then((supported) => {
        if (supported) {
          Linking.openURL(url).catch(() => {});
        } else {
          console.warn('Cannot open URL scheme:', url);
        }
      })
      .catch(() => {});
    return false;
  };

  // Handle messages from injected JS (used to capture location changes inside the WebView)
  const handleWebViewMessage = (event) => {
    try {
      console.debug('[WebView] handleWebViewMessage raw=', event.nativeEvent.data);
      const data = JSON.parse(event.nativeEvent.data);
      console.debug('[WebView] handleWebViewMessage parsed=', data);

      // Handle payment completed message posted by backend success page
      if (data && data.type === 'payment_completed') {
        console.debug('[WebView] payment_completed payload=', data);
        const foundRef = data.transactionId || data.paymentId || routeReference;
        try {
          navigation.navigate('PaymentPolling', { reference: foundRef });
        } catch (e) {
          console.debug('[WebView] navigation to PaymentPolling failed, falling back to verifyPayment', e);
          verifyPayment(foundRef);
        }
        return;
      }

      if (data && data.type === 'external_redirect' && data.url) {
        console.log('Received external redirect from WebView:', data.url);
        // If it's an app-scheme redirect, verify payment and prevent WebView navigation
        if (data.url.startsWith('rentapp:') || data.url.includes('payment/success') || data.url.includes('transaction_id=')) {
          let foundRef = routeReference;
          try {
            const parsed = new URL(data.url);
            const q = parsed.searchParams;
            foundRef = foundRef || q.get('transaction_id') || q.get('reference') || q.get('payment_reference') || q.get('tx');
          } catch (e) {
            const m = data.url.match(/transaction_id=([^&]+)/) || data.url.match(/reference=([^&]+)/);
            if (m && m[1]) foundRef = decodeURIComponent(m[1]);
          }
          console.debug('[WebView] posting navigation to PaymentPolling with reference=', foundRef);
          try {
            navigation.navigate('PaymentPolling', { reference: foundRef });
          } catch (e) {
            console.debug('[WebView] navigation to PaymentPolling failed, falling back to verifyPayment', e);
            verifyPayment(foundRef);
          }
        }
      }
    } catch (e) {
      // ignore malformed messages
    }
  };

  const verifyPayment = async (refToUse) => {
    const ref = refToUse || routeReference;
    if (!ref) {
      Alert.alert('No reference', 'Payment reference is missing; cannot verify payment.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
      return;
    }

    setVerifying(true);
    setVerificationStatus('pending');
    setVerificationMessage('Verifying payment...');

    try {
      const response = await subscriptionService.verifySubscriptionPayment(ref);

      const isVerified = Boolean(
        response && (
          response.success === true ||
          (typeof response.status === 'string' && response.status.toLowerCase().includes('success')) ||
          (typeof response.message === 'string' && response.message.toLowerCase().includes('verified')) ||
          (response.payment && response.payment.status === 'completed')
        )
      );

      if (isVerified) {
        setVerificationStatus('success');
        setVerificationMessage('Payment verified. Activating subscription...');
        // If backend returned a redirect_url, only open it if it's http(s).
        // Avoid opening custom-scheme redirects (rentapp://) directly from JS.
        if (response && response.redirect_url) {
          const url = response.redirect_url;
          if (typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
            try {
              await Linking.openURL(url);
              return;
            } catch (e) {
              console.warn('Failed to open redirect_url from server:', e);
              // continue to client-side navigation fallback
            }
          } else {
            console.debug('Ignoring non-http redirect_url from server:', url);
          }
        }
        // Attempt server-side activation to get subscription object
        try {
          const activateResult = await subscriptionService.activateSubscription();
          // activation may return a raw response or an object with 'subscription'
          const subscriptionObj = activateResult?.subscription || activateResult?.data || activateResult || null;
          if (subscriptionObj && subscriptionObj.id) {
            try { setUser({ ...user, subscription_plan: subscriptionObj }); } catch (e) {}
          }
          // Refresh subscription status from server to ensure client state is up-to-date
          try {
            const statusRes = await subscriptionService.checkStatus();
            const data = statusRes?.data || statusRes || {};
            const subscriptionFromStatus = data?.subscription || data;
            if (subscriptionFromStatus && subscriptionFromStatus.status === 'active') {
              try { setUser({ ...user, subscription_plan: subscriptionFromStatus }); } catch (e) {}
            }
          } catch (e) {
            // ignore: best-effort refresh
          }
        } catch (e) {
          // ignore activation error; proceed to properties
          setVerificationStatus('failed');
          setVerificationMessage('Activation failed, proceeding to app.');
        }

        // Small delay so user sees confirmation UI
        await new Promise((res) => setTimeout(res, 900));

        // Redirect to Properties screen: prefer parent/root navigation then global helper
        const navigateToHome = () => {
          try {
            navigation.getParent?.()?.navigate?.('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
            return;
          } catch (e) {}

          try {
            if (isReadyRef.current) {
              navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
              return;
            }
          } catch (e) {}

          try { navigation.popToTop && navigation.popToTop(); } catch (e) {}
        };

        navigateToHome();
      } else {
        Alert.alert('Verification Failed', response?.message || 'Please contact support if payment was deducted.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (error) {
      console.error('Verification error:', error);
      Alert.alert('Error', 'Payment verification failed. Please contact support.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Complete Payment</Text>
      </View>

      <WebView
        ref={webViewRef}
        source={{ uri: paymentUrl }}
        style={styles.webview}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
        onNavigationStateChange={handleNavigationStateChange}
        originWhitelist={["http://*", "https://*"]}
        setSupportMultipleWindows={false}
        onMessage={handleWebViewMessage}
        injectedJavaScript={
          `(function() {
             function notify(url) {
               try {
                 window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'external_redirect', url: url || window.location.href }));
               } catch (e) {}
             }

             // capture changes to location
             var pushState = history.pushState;
             history.pushState = function() { pushState.apply(history, arguments); notify(); };
             var replaceState = history.replaceState;
             history.replaceState = function() { replaceState.apply(history, arguments); notify(); };
             window.addEventListener('popstate', function() { notify(); });

             // intercept window.open to avoid external intents
             try {
               var origOpen = window.open;
               window.open = function(url) { notify(url); try { return { closed: true }; } catch(e) { return null; } };
             } catch (e) {}

             // intercept clicks on anchor tags and target=_blank
             try {
               document.addEventListener('click', function(e) {
                 try {
                   var el = e.target && e.target.closest ? e.target.closest('a') : null;
                   if (!el) return;
                   var href = el.href;
                   if (!href) return;
                   var isHttp = href.indexOf('http://') === 0 || href.indexOf('https://') === 0;
                   if (el.target === '_blank' || !isHttp) {
                     e.preventDefault();
                     notify(href);
                   }
                 } catch (e) {}
               }, true);
             } catch (e) {}

             // also poll for direct assign to window.location
             var last = window.location.href;
             setInterval(function() {
               if (window.location.href !== last) { last = window.location.href; notify(); }
             }, 300);
             notify();
           })();`
        }
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={(error) => {
          console.error('WebView error:', error);
          Alert.alert('Error', 'Failed to load payment page');
        }}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        startInLoadingState={true}
        scalesPageToFit={true}
        mixedContentMode="always"
        cacheEnabled={false}
        thirdPartyCookiesEnabled={true}
      />

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading payment gateway...</Text>
        </View>
      )}

      {verifying && (
        <View style={styles.verifyingOverlay}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.verifyingText}>{verificationMessage}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  webview: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: { marginTop: 10, fontSize: 16, color: '#666' },
  verifyingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  verifyingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
  },
});

export default PaymentWebViewScreen;
