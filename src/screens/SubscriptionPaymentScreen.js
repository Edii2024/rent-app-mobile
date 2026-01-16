import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Alert,
  BackHandler,
  Text,
  TouchableOpacity,
} from 'react-native';
import WebView from 'react-native-webview';
import { useNavigation, useRoute } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuthStore } from '../store';
import { navigate, isReadyRef } from '../navigation/NavigationService';
import { subscriptionPaymentService, subscriptionService } from '../services';
import { Linking } from 'react-native';

const SubscriptionPaymentScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const webViewRef = useRef(null);

  const { user, setUser } = useAuthStore((state) => ({ user: state.user, setUser: state.setUser }));

  const { paymentUrl, paymentId, reference: routeReference, planId } = route.params || {};
  
  // Generate mock reference in dev mode if missing
  const effectiveReference = routeReference || (__DEV__ ? `DEV-MOCK-${Date.now()}` : null);

  const [loading, setLoading] = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);
  const [verifying, setVerifying] = useState(false);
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

  const confirmCancel = () => {
    Alert.alert('Cancel Payment', 'Are you sure you want to cancel this payment?', [
      { text: 'No', style: 'cancel' },
      { text: 'Yes', style: 'destructive', onPress: () => navigation.goBack() },
    ]);
  };

  const handleNavigationStateChange = (navState) => {
    const { url, canGoBack: canGoBackState } = navState;
    setCanGoBack(canGoBackState);

    console.log('🌐 SubscriptionPaymentScreen: WebView URL:', url);

    // Detect obvious success patterns and route to verification
    if (
      url.includes('/payments/success') ||
      url.includes('/payment/success') ||
      url.includes('payment_status=success') ||
      url.includes('checkout/success') ||
      url.includes('completed=true') ||
      url.includes('transaction_id=')
    ) {
      console.log('✅ Payment success detected, initial reference:', routeReference);
      
      // CRITICAL: Prioritize reference from URL params (backend's actual reference) over route param
      let foundRef = null;
      
      try {
        const parsed = new URL(url);
        const q = parsed.searchParams;
        // Priority: reference (SUB-*) > transaction_id (MP-*) > payment_reference > routeReference
        foundRef = q.get('reference') || q.get('transaction_id') || q.get('payment_reference') || q.get('tx') || routeReference;
        console.log('🔍 Extracted from URL params:', {
          reference: q.get('reference'),
          transaction_id: q.get('transaction_id'),
          payment_reference: q.get('payment_reference'),
          tx: q.get('tx'),
          routeReference: routeReference,
          finalRef: foundRef
        });
      } catch (e) {
        console.log('⚠️ URL parsing failed, trying regex:', e.message);
        const m = url.match(/reference=([^&]+)/) || url.match(/transaction_id=([^&]+)/);
        if (m && m[1]) {
          foundRef = decodeURIComponent(m[1]);
          console.log('🔍 Extracted via regex:', foundRef);
        } else {
          foundRef = routeReference;
        }
      }

      if (!foundRef) {
        console.error('❌ No payment reference found!', { url, routeReference });
        Alert.alert(
          'Missing Reference',
          'Payment reference is missing from the URL. Please contact support with your transaction details.',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
        return;
      }

      console.log('🎯 Final reference to verify:', foundRef);
      // Start verification flow
      verifyPaymentAndActivate(foundRef);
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

    console.log('🔗 SubscriptionPaymentScreen: Intercepting URL:', url);

    // Allow http/https
    if (url.startsWith('http://') || url.startsWith('https://')) return true;

    // Intercept app-scheme or known success patterns
    if (url.includes('payment/success') || url.includes('payments/success') || url.includes('transaction_id=')) {
      let foundRef = routeReference;
      console.log('✅ Success URL intercepted, initial reference:', foundRef);
      
      try {
        const parsed = new URL(url);
        const q = parsed.searchParams;
        foundRef = foundRef || q.get('transaction_id') || q.get('reference') || q.get('payment_reference') || q.get('tx');
        console.log('🔍 Extracted reference:', foundRef);
      } catch (e) {
        const m = url.match(/transaction_id=([^&]+)/) || url.match(/reference=([^&]+)/);
        if (m && m[1]) {
          foundRef = decodeURIComponent(m[1]);
          console.log('🔍 Extracted via regex:', foundRef);
        }
      }

      if (!foundRef) {
        console.error('❌ No payment reference in intercepted URL!', url);
      } else {
        console.log('🎯 Verifying with reference:', foundRef);
        verifyPaymentAndActivate(foundRef);
      }
      return false;
    }

    // Try to open external schemes in OS
    Linking.canOpenURL(url)
      .then((supported) => {
        if (supported) Linking.openURL(url).catch(() => {});
      })
      .catch(() => {});
    return false;
  };

  // Listen for messages posted by the return page
  const handleWebViewMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data && data.type === 'payment_completed') {
        const foundRef = data.transactionId || data.paymentId || routeReference;
        verifyPaymentAndActivate(foundRef);
      }
    } catch (e) {
      // ignore
    }
  };

  const verifyPaymentAndActivate = async (refToUse) => {
    const ref = refToUse || routeReference || effectiveReference;
    
    console.log('💳 verifyPaymentAndActivate called:', { refToUse, routeReference, effectiveReference, finalRef: ref });
    
    if (!ref) {
      console.error('❌ Payment reference is missing!');
      
      if (__DEV__) {
        // In dev mode, offer to use mock
        Alert.alert(
          'Missing Reference (DEV)',
          'Payment reference is missing. Would you like to use a mock reference for testing?',
          [
            { text: 'Cancel', onPress: () => navigation.goBack() },
            { 
              text: 'Use Mock', 
              onPress: () => {
                const mockRef = `DEV-MOCK-${Date.now()}`;
                console.log('🔧 Using mock reference:', mockRef);
                verifyPaymentAndActivate(mockRef);
              }
            },
          ]
        );
      } else {
        Alert.alert('No reference', 'Payment reference is missing; cannot verify payment. Please contact support.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
      return;
    }

    setVerifying(true);
    setVerificationMessage('Verifying payment...');
    console.log('🔄 Starting verification for reference:', ref);

    try {
      const result = await subscriptionPaymentService.handleModemPayReturn(ref);

      if (!result || !result.success) {
        Alert.alert('Verification Failed', result?.error || 'Payment verification failed.');
        setVerifying(false);
        return;
      }

      // If backend returned the activated subscription immediately, update user store.
      if (result.subscription) {
        try { setUser({ ...user, subscription_plan: result.subscription }); } catch (e) {}
      } else {
        // Activation may be queued; poll `getCurrentSubscription` a few times to pick it up.
        const maxPoll = 6;
        const pollDelay = 1000; // ms
        for (let i = 0; i < maxPoll; i += 1) {
          try {
            // eslint-disable-next-line no-await-in-loop
            const cs = await subscriptionService.getCurrentSubscription();
            const subscriptionObj = cs?.data || cs?.subscription || cs || null;
            if (subscriptionObj && subscriptionObj.status === 'active') {
              try { setUser({ ...user, subscription_plan: subscriptionObj }); } catch (e) {}
              break;
            }
          } catch (e) {
            // ignore transient errors and retry
          }
          // eslint-disable-next-line no-await-in-loop
          await new Promise((res) => setTimeout(res, pollDelay));
        }
      }

      // Small delay so user sees confirmation
      await new Promise((res) => setTimeout(res, 800));

      const navigateToHome = () => {
        try {
          // Preferred: navigate to Main -> Home -> HomeBase
          navigation.navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
          return;
        } catch (e) {}

        try {
          // If nested, ask parent to perform the same
          navigation.getParent?.()?.navigate?.('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
          return;
        } catch (e) {}

        try {
          // Use global navigation service when available
          if (isReadyRef.current) {
            navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
            return;
          }
        } catch (e) {}

        try {
          // Fallback: pop back
          navigation.goBack();
        } catch (e) {}
      };

      Alert.alert('Success', 'Payment verified and subscription activated.', [
        { text: 'OK', onPress: navigateToHome },
      ]);
    } catch (error) {
      console.error('verifyPaymentAndActivate error', error);
      Alert.alert('Error', 'An error occurred while verifying payment. Please contact support.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={confirmCancel} style={styles.cancelButton}>
          <MaterialIcons name="close" size={22} color="#333" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Complete Payment</Text>
          {__DEV__ && !routeReference && (
            <View style={styles.devBadge}>
              <Text style={styles.devBadgeText}>MOCK REF</Text>
            </View>
          )}
        </View>
        <View style={{ width: 36 }} />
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
             function safePost(obj){ try { window.ReactNativeWebView.postMessage(JSON.stringify(obj)); } catch (e) {} }
             function notify(url) { safePost({ type: 'external_redirect', url: url || window.location.href }); }
             var pushState = history.pushState;
             history.pushState = function() { pushState.apply(history, arguments); notify(); };
             var replaceState = history.replaceState;
             replaceState.apply = replaceState.apply || function(){};
             history.replaceState = function() { replaceState.apply(history, arguments); notify(); };
             window.addEventListener('popstate', function() { notify(); });
             try { var origOpen = window.open; window.open = function(url) { notify(url); try { return { closed: true }; } catch(e) { return null; } }; } catch (e) {}
             try { document.addEventListener('click', function(e) { var el = e.target && e.target.closest ? e.target.closest('a') : null; if (!el) return; var href = el.href; if (!href) return; var isHttp = href.indexOf('http://') === 0 || href.indexOf('https://') === 0; if (el.target === '_blank' || !isHttp) { e.preventDefault(); notify(href); } }, true); } catch (e) {}
             var last = window.location.href; setInterval(function() { if (window.location.href !== last) { last = window.location.href; notify(); } }, 300);

             // Periodically scan document text for common success markers and transaction id patterns
             var checkSuccess = function(){
               try {
                 var text = (document && document.body && document.body.innerText) ? document.body.innerText : '';
                 if (!text) return;
                 var lc = text.toLowerCase();
                 if (lc.indexOf('payment completed') !== -1 || lc.indexOf('status: completed') !== -1 || lc.indexOf('transaction id') !== -1) {
                   // Try to extract transaction id like MP-2026... or generic 'transaction id: <id>'
                   var m = text.match(/(MP-[A-Z0-9-]+)/i) || text.match(/transaction id[:\s]*([A-Za-z0-9-_]+)/i) || text.match(/reference[:\s]*([A-Za-z0-9-_]+)/i);
                   var tx = m && m[1] ? m[1].trim() : null;
                   safePost({ type: 'payment_completed', transactionId: tx || null, text: (text.substr(0, 300)) });
                 }
               } catch (e) { /* ignore */ }
             };
             setInterval(checkSuccess, 700);
           })();`
        }
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={(error) => {
          console.error('WebView error:', error);
          Alert.alert('Error', 'Failed to load payment page');
        }}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState
        mixedContentMode="always"
        cacheEnabled={false}
        thirdPartyCookiesEnabled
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
    paddingBottom: 12,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  headerTitle: { fontSize: 18, fontWeight: '600', textAlign: 'center' },
  devBadge: {
    backgroundColor: '#FF9800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  devBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  cancelButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  webview: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.9)',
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
  verifyingText: { marginTop: 12, fontSize: 16, color: '#fff', textAlign: 'center' },
});

export default SubscriptionPaymentScreen;
// Export the implemented component
