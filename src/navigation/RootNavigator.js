import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { Linking } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text, ActivityIndicator, View, BackHandler, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';

// Screens
import HomeScreen from '../screens/HomeScreen';
import SearchAndFilterScreen from '../screens/SearchAndFilterScreen';
import PropertyDetailScreen from '../screens/PropertyDetailScreen';
import SendInquiryScreen from '../screens/SendInquiryScreen';
import PaymentScreen from '../screens/PaymentScreen';
import ReportsScreen from '../screens/ReportsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import NawecScreen from '../screens/NawecScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import PlanSelectionScreen from '../screens/PlanSelectionScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import AccountSettingsScreen from '../screens/AccountSettingsScreen';
import MyPropertiesScreen from '../screens/MyPropertiesScreen';
import NotificationSettingsScreen from '../screens/NotificationSettingsScreen';
import HelpSupportScreen from '../screens/HelpSupportScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
import AddPropertyScreen from '../screens/AddPropertyScreen';
import PaymentWebViewScreen from '../screens/PaymentWebViewScreen';
import SubscriptionPaymentScreen from '../screens/SubscriptionPaymentScreen';
import PaymentSuccessScreen from '../screens/PaymentSuccessScreen';
import PaymentTest from '../screens/PaymentTest';
import PayRentInputScreen from '../screens/PayRentInputScreen';
import PaymentPollingScreen from '../screens/PaymentPollingScreen';

// Store
import { useAuthStore } from '../store';
import { authService } from '../services';
import { API_URL } from '../config';

// Helper to get token from SecureStore
const getToken = async () => {
  try {
    return await SecureStore.getItemAsync('auth_token');
  } catch (e) {
    return null;
  }
};

// Local stub to disable subscription flows while UI is removed
const subscriptionService = {
  checkStatus: async () => ({ has_active_subscription: false }),
  getPlans: async () => [],
  initiateSubscriptionPayment: async () => ({ success: false }),
  verifySubscriptionPayment: async () => ({ success: false }),
  activateSubscription: async () => ({}),
};
import { DEBUG_PAYMENT_URL, DEBUG_PAYMENT_REFERENCE } from '../config/debug';

import BottomTabs from './BottomTabs';
import { navigationRef as navRefFromService, isReadyRef as isReadyRefFromService, setNavigation } from './NavigationService';

const Stack = createNativeStackNavigator();

// Shared navigation ref for app-wide navigation from outside components
export const navigationRef = React.createRef();

const HomeStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="HomeBase" component={HomeScreen} />
      <Stack.Screen name="SendInquiry" component={SendInquiryScreen} />
      <Stack.Screen name="PaymentOptions" component={PaymentScreen} />
      {/* Alias for legacy callers using 'PaymentScreen' */}
      <Stack.Screen name="PaymentScreen" component={PaymentScreen} />
      <Stack.Screen name="PayRentInput" component={PayRentInputScreen} />
      <Stack.Screen name="PlanSelection" component={PlanSelectionScreen} />
        <Stack.Screen name="PaymentWebView" component={PaymentWebViewScreen} />
        <Stack.Screen name="SubscriptionPayment" component={SubscriptionPaymentScreen} />
          <Stack.Screen name="PaymentTest" component={PaymentTest} />
    </Stack.Navigator>
  );
};

const SearchStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="SearchBase" component={SearchAndFilterScreen} />
      <Stack.Screen name="PropertyList" component={HomeScreen} />
      <Stack.Screen name="SendInquiry" component={SendInquiryScreen} />
      {/* Alias for legacy callers using 'PaymentScreen' */}
      <Stack.Screen name="PaymentScreen" component={PaymentScreen} />
      <Stack.Screen name="PayRentInput" component={PayRentInputScreen} />
      <Stack.Screen name="PlanSelection" component={PlanSelectionScreen} />
      <Stack.Screen name="PaymentWebView" component={PaymentWebViewScreen} />
      <Stack.Screen name="SubscriptionPayment" component={SubscriptionPaymentScreen} />
    </Stack.Navigator>
  );
};

const ReportsStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="ReportsBase" component={ReportsScreen} />
    </Stack.Navigator>
  );
};

const ProfileStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="ProfileBase" component={ProfileScreen} />
      <Stack.Screen name="Nawec" component={NawecScreen} />
      <Stack.Screen name="PlanSelection" component={PlanSelectionScreen} />
      <Stack.Screen name="PaymentWebView" component={PaymentWebViewScreen} />
      <Stack.Screen name="SubscriptionPayment" component={SubscriptionPaymentScreen} />
      <Stack.Screen name="AccountSettings" component={AccountSettingsScreen} />
      <Stack.Screen name="MyProperties" component={MyPropertiesScreen} />
      <Stack.Screen name="AddProperty" component={AddPropertyScreen} />
      <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
      <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="SendInquiry" component={SendInquiryScreen} />
      <Stack.Screen name="PaymentOptions" component={PaymentScreen} />
      {/* Alias for legacy callers using 'PaymentScreen' */}
      <Stack.Screen name="PaymentScreen" component={PaymentScreen} />
    </Stack.Navigator>
  );
};

// Main tabs are provided by ./BottomTabs

export const RootNavigator = () => {
  const { user, token, setUser } = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);

  // Check if user is already logged in (has stored token)
  useEffect(() => {
    bootstrapAsync();
  }, []);

  // Handle Android back button
  useEffect(() => {
    const backAction = () => {
      if (token && user) {
        // If user is logged in and on main screen, show exit confirmation
        const currentRoute = navigationRef.current?.getCurrentRoute();
        if (currentRoute?.name === 'Main') {
          Alert.alert(
            'Exit App',
            'Are you sure you want to exit?',
            [
              {
                text: 'Cancel',
                onPress: () => null,
                style: 'cancel',
              },
              {
                text: 'Exit',
                onPress: () => BackHandler.exitApp(),
              },
            ],
            { cancelable: true }
          );
          return true; // Prevent default back behavior
        }
      }
      return false; // Allow default back behavior
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);

    return () => backHandler.remove();
  }, [token, user]);

  const bootstrapAsync = async () => {
    try {
      const storedToken = await SecureStore.getItemAsync('auth_token');
      console.debug('bootstrapAsync: storedToken present?', !!storedToken);
      if (storedToken) {
        // Restore token into state so API interceptor attaches it
        const setTokenFn = useAuthStore.getState().setToken;
        if (setTokenFn) setTokenFn(storedToken);
        // Try to restore current user and subscription so returning users
        // immediately see the correct app state (e.g., subscribed -> listings)
        try {
          const userResp = await authService.getCurrentUser();
          if (userResp) {
            setUser(userResp);
            console.debug('bootstrapAsync: restored user', userResp?.id ? `id=${userResp.id}` : '(no id)');
          } else {
            console.debug('bootstrapAsync: getCurrentUser returned no user');
          }

          // Refresh subscription status (will use cached logic)
          try {
            const status = await subscriptionService.checkStatus();
            if (status && status.has_active_subscription) {
              // store subscription in auth store if available
              const setSubscription = useAuthStore.getState().setSubscription;
              if (setSubscription) setSubscription(status.subscription || null);
            }
          } catch (e) {
            // ignore subscription retrieval errors during bootstrap
          }
        } catch (e) {
          // If validating token failed, clear it so app shows login
          await SecureStore.deleteItemAsync('auth_token');
          const setTokenFn = useAuthStore.getState().setToken;
          if (setTokenFn) setTokenFn(null);
        }
      }
    } catch (e) {
      console.error('Failed to restore token', e);
    } finally {
      setIsLoading(false);
    }
  };

  // Deep link runtime listener: handle incoming rentapp:// links while app is running
  useEffect(() => {
    const parseParam = (url, name) => {
      try {
        const m = url.match(new RegExp('[?&]' + name + '=([^&]+)'));
        return m && m[1] ? decodeURIComponent(m[1]) : null;
      } catch (e) {
        return null;
      }
    };

    const handleDeepLink = ({ url }) => {
      if (!url) return;
      // Only handle subscription/payment success links
      const isSuccess = url.includes('payment/success') || url.includes('payment-success') || url.includes('payment_success') || url.includes('payment?');
      if (!isSuccess) return;

      const transactionId = parseParam(url, 'transaction_id') || parseParam(url, 'transactionId') || parseParam(url, 'tx') || parseParam(url, 'reference');
      const subscriptionId = parseParam(url, 'subscription_id') || parseParam(url, 'sub_id');

      console.log('Payment success detected, refreshing user data and navigating to property listing', { transactionId, subscriptionId });
      
      // Refresh user data from server to get updated subscription status
      const refreshUserAndNavigate = async () => {
        try {
          // Fetch fresh user data from /api/auth/me endpoint
          const token = await getToken();
          if (token) {
            // Add cache busting to force fresh data
            const response = await fetch(`${API_URL}/api/auth/me?t=${Date.now()}`, {
              headers: {
                'Authorization': `Bearer ${token}`,
                'Accept': 'application/json',
              },
            });
            
            if (response.ok) {
              const data = await response.json();
              if (data.success && data.data) {
                // Update user in store with fresh subscription data
                useAuthStore.getState().setUser(data.data, true);
                console.log('✅ User data refreshed with subscription:', data.data.subscription_id, 'has_active:', data.data.has_active_subscription);
                
                // Also clear the subscription cache in property service
                const propertyService = (await import('../services')).propertyService;
                if (propertyService && propertyService.clearSubscriptionCache) {
                  propertyService.clearSubscriptionCache();
                }
              }
            }
          }
        } catch (e) {
          console.error('Failed to refresh user data:', e);
        }
        
        // Short delay to ensure state updates propagate
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Navigate to property listing regardless
        try {
          navRefFromService.current?.navigate?.('Main', { 
            screen: 'Home', 
            params: { 
              screen: 'HomeBase', 
              params: { transactionId, subscriptionId, fromPayment: true, refresh: Date.now() }
            } 
          });
          console.log('✅ Navigated to HomeBase');
        } catch (e) {
          console.error('Navigation error:', e);
        }
      };
      
      refreshUserAndNavigate();
    };

    // Handle initial URL if app was cold-started via deep link
    Linking.getInitialURL().then((initialUrl) => {
      if (initialUrl) handleDeepLink({ url: initialUrl });
    }).catch(() => {});

    // Subscribe to incoming links while app is running
    const sub = Linking.addEventListener('url', handleDeepLink);
    return () => {
      try { sub.remove(); } catch (e) { /* ignore */ }
    };
  }, [navigationRef]);

  // Dev-only: auto-open Payment screen for local testing when debug URL provided
  useEffect(() => {
    // Keep the dev auto-open behavior, but don't force the checkout screen on login.
    // Instead: if the user already has an active subscription, show the property listings (Home),
    // otherwise open the PlanSelection screen so users without subscriptions see plans first.
    if (!__DEV__ || !DEBUG_PAYMENT_URL) return;
    if (isLoading) return;
    if (!(token && user)) return;

    const hasActiveSubscription = !!(user?.subscription_plan && user.subscription_plan.status === 'active');

        const tryOpen = () => {
      try {
            if (hasActiveSubscription) {
              // Open main Home listing
              navRefFromService.current?.navigate?.('Main', {
                screen: 'Home',
                params: { screen: 'HomeBase' },
              });
            } else {
              // Open plan selection for unsubscribed users
              navRefFromService.current?.navigate?.('Main', {
                screen: 'Home',
                params: { screen: 'PlanSelection' },
              });
            }
      } catch (e) {
        // ignore until ready
      }
    };

    tryOpen();
    const t1 = setTimeout(tryOpen, 500);
    const t2 = setTimeout(tryOpen, 1500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isLoading, token, user, navigationRef.current, DEBUG_PAYMENT_URL]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  return (
      <NavigationContainer
      ref={(r) => setNavigation(r)}
      onReady={() => { isReadyRefFromService.current = true; }}
      onUnmount={() => { isReadyRefFromService.current = false; }}
      linking={{
        prefixes: ['rentapp://', 'https://rentapp.app'],
        config: {
          screens: {
            Main: {
              path: 'main',
            },
            Payment: 'payment',
            PlanSelection: 'subscription',
            Login: 'login',
          },
        },
      }}
      >
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/* Top-level screen for deep-links (always available) */}
        <Stack.Screen name="PaymentPolling" component={PaymentPollingScreen} />
        {token && user ? (
          // User is logged in - Main tab navigator handles app routes
          <>
            <Stack.Screen 
              name="Main" 
              component={BottomTabs}
              options={{
                gestureEnabled: false, // Disable swipe back on Android
              }}
            />
          </>
        ) : (
          // User is not logged in
          <Stack.Group screenOptions={{ animationEnabled: true }}>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
            {/* alias to tolerate lowercase deep-links */}
            <Stack.Screen name="forgotpassword" component={ForgotPasswordScreen} />
            <Stack.Screen name="PlanSelection" component={PlanSelectionScreen} />
          </Stack.Group>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
