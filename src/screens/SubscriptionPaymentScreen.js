import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
  Linking,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import openUrlWithFallback from '../utils/openUrlWithFallback';
import { subscriptionService } from '../services';
import { useAuthStore } from '../store';
import { parseApiError } from '../utils/errorHandler';

// No native WebView for external gateways: we open external browser instead

const SubscriptionPaymentScreen = ({ route, navigation }) => {
  // Accept multiple possible param names that may come from the backend
  const params = route.params || {};
  const paymentUrl = params.paymentUrl || params.payment_link || params.paymentLink || params.payment_url;
  const reference = params.reference || params.ref || params.metadata?.reference || params.reference_id;
  const planId = params.planId || params.plan_id;
  const paymentId = params.paymentId || params.payment_id || params.paymentIntentId;
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [webviewLoading, setWebviewLoading] = useState(false);
  const [showWebView, setShowWebView] = useState(!!paymentUrl);
  const { setUser, user } = useAuthStore();

  const parseQueryParams = (rawUrl) => {
    try {
      const q = {};
      const url = rawUrl.split('?')[1] || '';
      url.split('&').forEach((pair) => {
        if (!pair) return;
        const [k, v] = pair.split('=');
        q[decodeURIComponent(k || '')] = decodeURIComponent(v || '');
      });
      return q;
    } catch (e) {
      return {};
    }
  };

  const handleWebViewNavigationStateChange = async (navState) => {
    const url = navState.url || '';

    // Quick checks for known success/failure keywords
    const lowered = url.toLowerCase();
    if (lowered.includes('success') || lowered.includes('payment-success') || lowered.includes('status=success')) {
      setShowWebView(false);
      await verifyPaymentAndActivate();
      return;
    }

    if (lowered.includes('cancel') || lowered.includes('payment-cancelled') || lowered.includes('status=cancel')) {
      setShowWebView(false);
      Alert.alert('Payment Cancelled', 'You cancelled the payment. You can try again.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
      return;
    }

    // Sometimes providers include a token/reference in query params instead of path
    const params = parseQueryParams(url);
    if (params.reference || params.ref || params.payment_reference || params.token) {
      // If provider redirects back with a reference/token, try verification
      setShowWebView(false);
      await verifyPaymentAndActivate();
    }
  };

  // If on web and we opened the payment in a new tab, poll the server for verification
  useEffect(() => {
    let mounted = true;
      if (Platform.OS === 'web' && showWebView && paymentUrl) {
        // If the popup was already opened by the initiating screen (PlanSelection),
        // avoid opening another window here to prevent duplicate tabs/popups.
        const openedByApp = params.openedByApp;

        if (reference) setVerifying(true);

        if (!openedByApp) {
          // Open in new tab/window
          try {
            if (typeof window !== 'undefined') {
              window.open(paymentUrl, '_blank');
            }
          } catch (e) {
            // fallback to expo-web-browser (non-blocking)
            WebBrowser.openBrowserAsync(paymentUrl).catch(() => {});
          }
        }

        // If we have a reference, start polling in background
        if (reference) {
          (async () => {
            const ok = await verifyWithRetries(reference);
            if (mounted && !ok) {
              setVerifying(false);
            }
          })();
        }
      }

    return () => {
      mounted = false;
    };
  }, [showWebView, paymentUrl, reference]);

  // Listen for deep links (native) in case the payment opened an external browser/app
  useEffect(() => {
    const handleUrl = ({ url }) => {
      if (!url) return;
      if (url.includes('success') || url.includes('payment-success')) {
        verifyPaymentAndActivate();
      }
      if (url.includes('cancel') || url.includes('payment-cancelled')) {
        Alert.alert('Payment Cancelled', 'You cancelled the payment.');
        navigation.goBack();
      }
    };

    const subscription = Linking.addEventListener ? Linking.addEventListener('url', handleUrl) : Linking.addListener('url', handleUrl);

    return () => {
      if (subscription && subscription.remove) subscription.remove();
      else if (Linking.removeEventListener) Linking.removeEventListener('url', handleUrl);
    };
  }, []);

  // Fallback: if we are not showing a WebView (maybe user returned) try verification once
  useEffect(() => {
    if (!showWebView && reference) {
      // small delay to let any navigation settle
      const t = setTimeout(() => {
        verifyPaymentAndActivate();
      }, 800);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [showWebView, reference]);

  const openInBrowser = async () => {
    if (!paymentUrl) {
      console.warn('openInBrowser: missing paymentUrl', { params });
      Alert.alert('Missing URL', 'Payment URL is not available. Please try again.');
      return;
    }
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        try {
          window.open(paymentUrl, '_blank');
          return;
        } catch (innerErr) {
          // fall through to fallback helper
        }
      }

      await openUrlWithFallback(paymentUrl);
    } catch (e) {
      console.error('openInBrowser: error opening payment URL', e);
      const message = e?.message || String(e);
      Alert.alert('Failed to open checkout', `Could not open the payment page: ${message}`);
    }
  };

  const retryVerification = async () => {
    if (!reference) {
      Alert.alert('No Reference', 'Payment reference is missing.');
      return;
    }
    await verifyPaymentAndActivate();
  };

  const verifyPaymentAndActivate = async () => {
    try {
      setVerifying(true);

      // Verify payment
      const verifyResult = await subscriptionService.verifySubscriptionPayment(reference);

      if (verifyResult.success || verifyResult.status === 'success') {
        // Activate subscription
        const activateResult = await subscriptionService.activateSubscription();

        if (activateResult.subscription) {
          // Update user with new subscription
          setUser({
            ...user,
            subscription_plan: activateResult.subscription,
          });

          Alert.alert('✅ Success!', 'Your subscription is now active. Redirecting to properties...', [
            {
              text: 'Continue',
              onPress: () => {
                // Reset at the root navigator to ensure 'Main' route exists
                const getRootNav = (nav) => {
                  let r = nav;
                  try {
                    while (r.getParent && r.getParent()) {
                      const p = r.getParent();
                      if (!p) break;
                      r = p;
                    }
                  } catch (e) {
                    // ignore
                  }
                  return r;
                };

                const rootNav = getRootNav(navigation);
                try {
                  rootNav.reset({ index: 0, routes: [{ name: 'Main' }] });
                } catch (e) {
                  // If reset fails, fallback to local reset
                  navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
                }

                // Small delay then open MyProperties under Profile tab
                setTimeout(() => {
                  try {
                    navigation.navigate('Profile', { screen: 'MyProperties' });
                  } catch (e) {
                    // Fallback: just go to main screen
                    console.warn('Navigation to MyProperties failed', e);
                  }
                }, 150);
              },
            },
          ]);
        } else {
          Alert.alert('Subscription', 'Subscription activated, but could not retrieve details. Returning to main screen.', [
            { text: 'OK', onPress: () => {
                const getRootNav = (nav) => {
                  let r = nav;
                  try {
                    while (r.getParent && r.getParent()) {
                      const p = r.getParent();
                      if (!p) break;
                      r = p;
                    }
                  } catch (e) {
                    // ignore
                  }
                  return r;
                };
                const rootNav = getRootNav(navigation);
                try { rootNav.reset({ index: 0, routes: [{ name: 'Main' }] }); }
                catch (e) { navigation.reset({ index: 0, routes: [{ name: 'Main' }] }); }
              } },
          ]);
        }
      } else {
        Alert.alert(
          'Payment Verification',
          'Your payment is being verified. Please check back shortly.',
          [
            {
              text: 'OK',
              onPress: () => navigation.goBack(),
            },
          ]
        );
      }
    } catch (error) {
      console.error('Verification error:', error);
      Alert.alert('Verification Failed', parseApiError(error), [
        {
          text: 'Retry',
          onPress: () => verifyPaymentAndActivate(),
        },
        {
          text: 'Back',
          onPress: () => navigation.goBack(),
        },
      ]);
    } finally {
      setVerifying(false);
    }
  };

  // Polling helper for web / external browser flows
  const verifyWithRetries = async (referenceToCheck, maxAttempts = 12, interval = 3000) => {
    let attempts = 0;
    while (attempts < maxAttempts) {
      try {
        const result = await subscriptionService.verifySubscriptionPayment(referenceToCheck);
        if (result && (result.success || result.status === 'success')) {
          // Found success - run the same activation flow used by WebView callback
          await verifyPaymentAndActivate();
          return true;
        }
      } catch (err) {
        // If backend returns a 402 or similar expected response, break and let UI handle
        // Otherwise ignore and retry
      }

      attempts += 1;
      // eslint-disable-next-line no-await-in-loop
      await new Promise((res) => setTimeout(res, interval));
    }

    return false;
  };

  const pollRef = useRef(false);

  // Aggressive polling: if we have a reference and we're not showing the WebView,
  // poll the backend frequently to detect completion faster (useful when payment
  // happens in external browser).
  useEffect(() => {
    let cancelled = false;

    const startPolling = async () => {
      if (!reference || pollRef.current || cancelled) return;
      pollRef.current = true;
      setVerifying(true);
      // Try frequently for ~60 seconds (30 attempts x 2000ms)
      const ok = await verifyWithRetries(reference, 30, 2000);
      if (!cancelled) setVerifying(false);
      pollRef.current = false;
      if (!ok && !cancelled) {
        // leave user on verification screen to retry manually
      }
    };

    // Start polling when we are not actively displaying the WebView (external flow)
    if (!showWebView && reference) {
      startPolling();
    }

    return () => {
      cancelled = true;
      pollRef.current = false;
    };
  }, [reference, showWebView]);

  if (verifying) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.verifyingText}>Verifying your payment...</Text>
      </View>
    );
  }

  if (showWebView && paymentUrl) {
    // On web, open the payment URL in a new window and show a redirecting screen
    if (Platform.OS === 'web') {
      return (
        <View style={[styles.container, styles.center]}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.verifyingText}>Redirecting to payment...</Text>
          {typeof window !== 'undefined' && (window.open(paymentUrl, '_blank') || WebBrowser.openBrowserAsync(paymentUrl))}
        </View>
      );
    }

    // On native platforms we open the external browser (handled in useEffect)
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.verifyingText}>Opening payment in your browser…</Text>
        <Text style={{ marginTop: 12, color: '#666', textAlign: 'center' }}>
          The checkout opens in the system browser. After completing payment you'll be redirected back to the app.
        </Text>
        <View style={{ marginTop: 16 }}>
          <TouchableOpacity onPress={openInBrowser} style={styles.reopenButton}>
            <Text style={styles.reopenButtonText}>Reopen checkout</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, styles.center]}>
      <Text style={styles.title}>Processing Payment</Text>
      <Text style={{ marginTop: 8, color: '#666' }}>{reference ? `Reference: ${reference}` : ''}</Text>
      <ActivityIndicator size="large" color="#4CAF50" style={{ marginTop: 12 }} />

      <View style={{ marginTop: 24 }}>
        {paymentUrl && (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>Checkout opened in browser</Text>
            <TouchableOpacity onPress={openInBrowser} style={styles.reopenButton}>
              <Text style={styles.reopenButtonText}>Reopen checkout</Text>
            </TouchableOpacity>
          </View>
        )}
        <TouchableOpacity onPress={openInBrowser} style={styles.actionButton}>
          <Text style={styles.actionButtonText}>Open payment in browser</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={retryVerification} style={[styles.actionButton, { marginTop: 12 }]}>
          <Text style={styles.actionButtonText}>Retry verification</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    marginTop: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  backButton: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.6)'
  },
  actionButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionButtonText: {
    color: 'white',
    fontWeight: '700',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginBottom: 16,
  },
  verifyingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  noticeBox: {
    backgroundColor: '#fff8e1',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  noticeText: {
    color: '#665200',
    marginBottom: 8,
    fontWeight: '600',
  },
  reopenButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 6,
  },
  reopenButtonText: {
    color: 'white',
    fontWeight: '700',
  },
});

export default SubscriptionPaymentScreen;
