import React, { useEffect, useState } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { Platform } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';
import * as SecureStore from 'expo-secure-store';
import { View, ActivityIndicator } from 'react-native';

// Create navigation ref
export const navigationRef = createNavigationContainerRef();

import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import SearchAndFilterScreen from './src/screens/SearchAndFilterScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import PlanSelectionScreen from './src/screens/PlanSelectionScreen';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialIcons } from '@expo/vector-icons';

const App = () => {
  const [appState, setAppState] = useState({
    isLoading: true,
    isAuthenticated: false,
    hasSubscription: false,
    initialRoute: 'Login'
  });

  useEffect(() => {
    checkInitialAuth();

    // Hide Android system navigation bar for immersive bottom-tab experience
    (async () => {
      if (Platform.OS === 'android') {
        try {
          await NavigationBar.setVisibilityAsync('hidden');
        } catch (e) {
          // ignore if expo-navigation-bar is not available or fails
        }
      }
    })();
  }, []);

  // React to auth store token changes so screens can trigger logout/login
  const authStore = require('./src/store').useAuthStore;
  useEffect(() => {
    const unsubscribe = authStore.subscribe((state) => {
      // If token becomes null/undefined, show login screen
      if (!state.token) {
        setAppState({ isLoading: false, isAuthenticated: false, hasSubscription: false, initialRoute: 'Login' });
      }
    });
    return () => unsubscribe();
  }, []);

  const checkInitialAuth = async () => {
    try {
      console.log('🔍 Checking initial auth status...');
      const token = await SecureStore.getItemAsync('auth_token');
      console.log('🔑 Found token:', token ? 'YES' : 'NO');
      // Always show Login on startup. Do not auto-authenticate from stored token.
      if (!token) {
        console.log('👤 No token, showing login screen');
        setAppState({ isLoading: false, isAuthenticated: false, hasSubscription: false, initialRoute: 'Login' });
        return;
      }

      // If a token exists, keep showing the Login screen while we verify in background
      setAppState({ isLoading: false, isAuthenticated: false, hasSubscription: false, initialRoute: 'Login' });
      // Clear stored auth to disable auto-login
      try {
        await SecureStore.deleteItemAsync('auth_token');
        await SecureStore.deleteItemAsync('refresh_token');
        await SecureStore.deleteItemAsync('user_data');
        await SecureStore.deleteItemAsync('subscription_data');
        console.debug('bootstrapAsync: cleared stored auth to disable auto-login');
      } catch (e) {
        console.warn('bootstrapAsync: failed to clear stored auth', e?.message || e);
      }
      // Ensure in-memory state is cleared
          // Clear in-memory auth state via auth store
          try {
            const setTokenFn = authStore.getState().setToken;
            const setUserFn = authStore.getState().setUser;
            if (setTokenFn) await setTokenFn(null);
            if (setUserFn) setUserFn(null);
          } catch (e) {
            console.warn('Failed to clear in-memory auth state', e?.message || e);
          }

      console.log('✅ Token exists, verifying with server...');
      await verifyTokenAndCheckSubscription(token);
    } catch (error) {
      console.error('❌ Initial auth check error:', error);
      setAppState({ isLoading: false, isAuthenticated: false, hasSubscription: false, initialRoute: 'Login' });
    }
  };

  const verifyTokenAndCheckSubscription = async (token) => {
    try {
      const api = require('./src/services/api').default;
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      const userResponse = await api.get('/auth/me');
      console.log('✅ Token valid, user:', userResponse.data.id);
      const subResponse = await api.get('/subscription/status');
      // Support multiple possible shapes returned by different endpoints
      const hasActiveSubscription = !!(
        subResponse?.data?.active ||
        subResponse?.data?.has_active_subscription ||
        subResponse?.data?.hasActive ||
        (subResponse?.data && subResponse.data.subscription && subResponse.data.subscription.status === 'active')
      );
      console.log('💰 Subscription active:', hasActiveSubscription);
      // Do not auto-login the user. Update subscription info only so UI can reflect plan status if needed.
      setAppState((prev) => ({ ...prev, isLoading: false, hasSubscription: hasActiveSubscription }));
      } catch (error) {
      console.error('❌ Verification error:', error.response?.status);
      if (error.response?.status === 401 || error.response?.status === 403) {
        await SecureStore.deleteItemAsync('auth_token');
        await SecureStore.deleteItemAsync('refresh_token');
        await SecureStore.deleteItemAsync('user_data');
        setAppState({ isLoading: false, isAuthenticated: false, hasSubscription: false, initialRoute: 'Login' });
      } else if (error.response?.status === 401 || error.response?.data?.requires_auth) {
        setAppState({ isLoading: false, isAuthenticated: true, hasSubscription: false, initialRoute: 'PlanSelection' });
      } else {
        setAppState({ isLoading: false, isAuthenticated: false, hasSubscription: false, initialRoute: 'Login' });
      }
    }
  };

  const handleLoginSuccess = async (token, subscriptionActive) => {
    console.log('🎉 Login success handler called');
    setAppState({ isLoading: false, isAuthenticated: true, hasSubscription: subscriptionActive, initialRoute: subscriptionActive ? 'Properties' : 'Subscription' });
  };

  const handleLogout = async () => {
    try {
      await SecureStore.deleteItemAsync('auth_token');
      await SecureStore.deleteItemAsync('refresh_token');
      await SecureStore.deleteItemAsync('user_data');
      await SecureStore.deleteItemAsync('subscription_data');
    } catch (e) {
      console.warn('handleLogout: failed to clear secure store', e);
    }
    setAppState({ isLoading: false, isAuthenticated: false, hasSubscription: false, initialRoute: 'Login' });
  };

  if (appState.isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      {
        // Provide a minimal navigation proxy for screens rendered outside a navigator
        (() => {
          const navProxy = {
            navigate: (name, params) => {
              try {
                // Try direct navigation first
                if (navigationRef.current && typeof navigationRef.current.navigate === 'function') {
                  navigationRef.current.navigate(name, params);
                  return;
                }
              } catch (e) {
                // ignore and try nested fallback below
              }

              try {
                // Fallback: many screens are nested under Main->Home. Try routing there.
                if (navigationRef.current && typeof navigationRef.current.navigate === 'function') {
                  navigationRef.current.navigate('Main', { screen: 'Home', params: { screen: name, params } });
                  return;
                }
              } catch (e) {
                // Last-resort: attempt to dispatch a replace-like action or no-op
                console.warn('navProxy.navigate: unable to navigate to', name, e?.message || e);
              }
            },
            goBack: () => navigationRef.current?.goBack && navigationRef.current.goBack(),
            replace: (name, params) => navigationRef.current?.dispatch && navigationRef.current.dispatch({ type: 'REPLACE', payload: { name, params } }),
          };

          if (!appState.isAuthenticated) {
            return <LoginScreen onLoginSuccess={handleLoginSuccess} navigation={navProxy} />;
          }

          if (!appState.hasSubscription) {
            return (
              <PlanSelectionScreen
                onSubscriptionSuccess={() => setAppState(prev => ({ ...prev, hasSubscription: true, initialRoute: 'Home' }))}
                onLogout={handleLogout}
                navigation={navProxy}
              />
            );
          }

          // Authenticated and has subscription: render bottom tabs
          const Tab = createBottomTabNavigator();

          return (
            <Tab.Navigator
              screenOptions={({ route }) => ({
                headerShown: false,
                tabBarIcon: ({ color, size }) => {
                  let iconName = 'home';
                  if (route.name === 'Home') iconName = 'home';
                  else if (route.name === 'Search') iconName = 'search';
                  else if (route.name === 'Reports') iconName = 'assessment';
                  else if (route.name === 'Profile') iconName = 'person';
                  return <MaterialIcons name={iconName} size={size} color={color} />;
                },
                tabBarActiveTintColor: '#4CAF50',
                tabBarInactiveTintColor: '#777',
                tabBarStyle: { height: 56, paddingBottom: 4 },
              })}
            >
              <Tab.Screen name="Home" component={HomeScreen} />
              <Tab.Screen name="Search" component={SearchAndFilterScreen} />
              <Tab.Screen name="Reports" component={ReportsScreen} />
              <Tab.Screen name="Profile">
                {() => <ProfileScreen onLogout={handleLogout} />}
              </Tab.Screen>
            </Tab.Navigator>
          );
        })()
      }
    </NavigationContainer>
  );
};

export default App;
