import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { Linking } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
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
import SubscriptionPaymentScreen from '../screens/SubscriptionPaymentScreen';
import PaymentWebViewScreen from '../screens/PaymentWebViewScreen';
import PaymentSuccessScreen from '../screens/PaymentSuccessScreen';
import PaymentTest from '../screens/PaymentTest';
import PayRentInputScreen from '../screens/PayRentInputScreen';

// Store
import { useAuthStore } from '../store';
import { DEBUG_PAYMENT_URL, DEBUG_PAYMENT_REFERENCE } from '../config/debug';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const HomeStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="HomeBase" component={HomeScreen} />
      <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} />
      <Stack.Screen name="SendInquiry" component={SendInquiryScreen} />
      <Stack.Screen name="PaymentOptions" component={PaymentScreen} />
      {/* Alias for legacy callers using 'PaymentScreen' */}
      <Stack.Screen name="PaymentScreen" component={PaymentScreen} />
      <Stack.Screen name="PayRentInput" component={PayRentInputScreen} />
      <Stack.Screen name="PlanSelection" component={PlanSelectionScreen} />
        <Stack.Screen name="SubscriptionPayment" component={SubscriptionPaymentScreen} />
        <Stack.Screen name="PaymentWebView" component={PaymentWebViewScreen} />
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
      <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} />
      <Stack.Screen name="SendInquiry" component={SendInquiryScreen} />
      {/* Alias for legacy callers using 'PaymentScreen' */}
      <Stack.Screen name="PaymentScreen" component={PaymentScreen} />
      <Stack.Screen name="PayRentInput" component={PayRentInputScreen} />
      <Stack.Screen name="PlanSelection" component={PlanSelectionScreen} />
      <Stack.Screen name="SubscriptionPayment" component={SubscriptionPaymentScreen} />
      <Stack.Screen name="PaymentWebView" component={PaymentWebViewScreen} />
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
      <Stack.Screen name="SubscriptionPayment" component={SubscriptionPaymentScreen} />
      <Stack.Screen name="PaymentWebView" component={PaymentWebViewScreen} />
      <Stack.Screen name="AccountSettings" component={AccountSettingsScreen} />
      <Stack.Screen name="MyProperties" component={MyPropertiesScreen} />
      <Stack.Screen name="AddProperty" component={AddPropertyScreen} />
      <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
      <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} />
      <Stack.Screen name="SendInquiry" component={SendInquiryScreen} />
      <Stack.Screen name="PaymentOptions" component={PaymentScreen} />
      {/* Alias for legacy callers using 'PaymentScreen' */}
      <Stack.Screen name="PaymentScreen" component={PaymentScreen} />
    </Stack.Navigator>
  );
};

const MainNavigator = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, size }) => {
          let iconName;

          if (route.name === 'Home') {
            iconName = 'home';
          } else if (route.name === 'Search') {
            iconName = 'search';
          } else if (route.name === 'Reports') {
            iconName = 'assessment';
          } else if (route.name === 'Profile') {
            iconName = 'person';
          }

          return <MaterialIcons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#4CAF50',
        tabBarInactiveTintColor: '#999',
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: '#eee',
          paddingBottom: 4,
          height: 56,
        },
        tabBarLabel: ({ color }) => {
          let label;
          if (route.name === 'Home') label = 'Home';
          else if (route.name === 'Search') label = 'Search';
          else if (route.name === 'Reports') label = 'Reports';
          else if (route.name === 'Profile') label = 'Profile';

          return <Text style={{ color, fontSize: 10 }}>{label}</Text>;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeStack} />
      <Tab.Screen name="Search" component={SearchStack} />
      <Tab.Screen name="Reports" component={ReportsStack} />
      <Tab.Screen name="Profile" component={ProfileStack} />
    </Tab.Navigator>
  );
};

export const RootNavigator = () => {
  const { user, token, setUser, setToken } = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);
  const navigationRef = React.useRef();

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
      if (storedToken) {
        setToken(storedToken);
        // Optionally fetch user data here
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

      const transactionId = parseParam(url, 'transaction_id') || parseParam(url, 'tx') || parseParam(url, 'reference');
      const subscriptionId = parseParam(url, 'subscription_id') || parseParam(url, 'sub_id');

      // Navigate to SubscriptionPayment (PaymentSuccessScreen) with params
      try {
        navigationRef.current?.navigate('SubscriptionPayment', { transactionId, subscriptionId });
      } catch (e) {
        // ignore navigation errors until ready
      }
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
          navigationRef.current?.navigate('Main', {
            screen: 'Home',
            params: { screen: 'HomeBase' },
          });
        } else {
          // Open plan selection for unsubscribed users
          navigationRef.current?.navigate('Main', {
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
      ref={navigationRef}
      linking={{
        prefixes: ['rentapp://', 'https://rentapp.app'],
        config: {
          screens: {
            Main: {
              path: 'main',
            },
            Payment: 'payment',
            PlanSelection: 'subscription',
            SubscriptionPayment: 'payment/success',
            Login: 'login',
          },
        },
      }}
    >
      {/* Top-level screen for deep-links (always available) */}
      <Stack.Screen name="SubscriptionPayment" component={PaymentSuccessScreen} />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {token && user ? (
          // User is logged in - only Main screen (tabs handle all routes)
          <Stack.Screen 
            name="Main" 
            component={MainNavigator}
            options={{
              gestureEnabled: false, // Disable swipe back on Android
            }}
          />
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
