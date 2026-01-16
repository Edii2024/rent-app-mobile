import React, { useEffect } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MaterialIcons } from '@expo/vector-icons';
import { Platform, StatusBar } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';

// Screens
import HomeScreen from '../screens/HomeScreen';
import SearchAndFilterScreen from '../screens/SearchAndFilterScreen';
import PropertyDetailScreen from '../screens/PropertyDetailScreen';
import PropertyRatingsScreen from '../screens/PropertyRatingsScreen';
import SendInquiryScreen from '../screens/SendInquiryScreen';
import PaymentScreen from '../screens/PaymentScreen';
import ReportsScreen from '../screens/ReportsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import AccountSettingsScreen from '../screens/AccountSettingsScreen';
import NotificationSettingsScreen from '../screens/NotificationSettingsScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import HelpSupportScreen from '../screens/HelpSupportScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
import PlanSelectionScreen from '../screens/PlanSelectionScreen';
import PaymentWebViewScreen from '../screens/PaymentWebViewScreen';
import SubscriptionPaymentScreen from '../screens/SubscriptionPaymentScreen';
import PayRentInputScreen from '../screens/PayRentInputScreen';
import MyPropertiesScreen from '../screens/MyPropertiesScreen';
import AddPropertyScreen from '../screens/AddPropertyScreen';
import PaymentTest from '../screens/PaymentTest';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const HomeStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="HomeBase" component={HomeScreen} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} />
    <Stack.Screen name="PropertyRatings" component={PropertyRatingsScreen} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    <Stack.Screen name="SendInquiry" component={SendInquiryScreen} />
    <Stack.Screen name="PaymentOptions" component={PaymentScreen} />
    <Stack.Screen name="PaymentScreen" component={PaymentScreen} />
    <Stack.Screen name="PayRentInput" component={PayRentInputScreen} />
    <Stack.Screen name="PlanSelection" component={PlanSelectionScreen} />
    <Stack.Screen name="PaymentWebView" component={PaymentWebViewScreen} />
    <Stack.Screen name="SubscriptionPayment" component={SubscriptionPaymentScreen} />
    <Stack.Screen name="PaymentTest" component={PaymentTest} />
  </Stack.Navigator>
);

const SearchStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="SearchBase" component={SearchAndFilterScreen} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} />
    <Stack.Screen name="PropertyRatings" component={PropertyRatingsScreen} />
    <Stack.Screen name="PropertyList" component={HomeScreen} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    <Stack.Screen name="SendInquiry" component={SendInquiryScreen} />
    <Stack.Screen name="PaymentScreen" component={PaymentScreen} />
    <Stack.Screen name="PayRentInput" component={PayRentInputScreen} />
    <Stack.Screen name="PlanSelection" component={PlanSelectionScreen} />
    <Stack.Screen name="PaymentWebView" component={PaymentWebViewScreen} />
    <Stack.Screen name="SubscriptionPayment" component={SubscriptionPaymentScreen} />
  </Stack.Navigator>
);

const ReportsStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="ReportsBase" component={ReportsScreen} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
  </Stack.Navigator>
);

const ProfileStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="ProfileBase" component={ProfileScreen} />
    <Stack.Screen name="Nawec" component={SendInquiryScreen} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} />
    <Stack.Screen name="PropertyRatings" component={PropertyRatingsScreen} />
    <Stack.Screen name="PlanSelection" component={PlanSelectionScreen} />
    <Stack.Screen name="PaymentWebView" component={PaymentWebViewScreen} />
    <Stack.Screen name="SubscriptionPayment" component={SubscriptionPaymentScreen} />
    <Stack.Screen name="AccountSettings" component={AccountSettingsScreen} />
    <Stack.Screen name="MyProperties" component={MyPropertiesScreen} />
    <Stack.Screen name="AddProperty" component={AddPropertyScreen} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
    <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
    <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
    <Stack.Screen name="SendInquiry" component={SendInquiryScreen} />
    <Stack.Screen name="PaymentOptions" component={PaymentScreen} />
    <Stack.Screen name="PaymentScreen" component={PaymentScreen} />
  </Stack.Navigator>
);

export default function BottomTabs() {
  useEffect(() => {
    // Hide native Android navigation bar and configure StatusBar
    const hideNavigationBar = async () => {
      if (Platform.OS === 'android') {
        try {
          // Hide navigation bar completely
          await NavigationBar.setVisibilityAsync('hidden');
          // Set behavior to stay hidden (overlay mode)
          await NavigationBar.setBehaviorAsync('overlay-swipe');
          // Make status bar translucent
          StatusBar.setTranslucent(true);
          StatusBar.setBackgroundColor('transparent');
          StatusBar.setBarStyle('dark-content');
          console.log('✅ Android navigation bar hidden, app navigation visible');
        } catch (error) {
          console.warn('⚠️ NavigationBar API not available:', error);
        }
      }
    };

    hideNavigationBar();

    // Re-apply on app state change (prevent showing when returning to app)
    const interval = setInterval(() => {
      if (Platform.OS === 'android') {
        NavigationBar.setVisibilityAsync('hidden').catch(() => {});
      }
    }, 2000);

    // Cleanup function
    return () => {
      clearInterval(interval);
    };
  }, []);
  
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, size }) => {
          let iconName = 'home';
          if (route.name === 'Search') iconName = 'search';
          else if (route.name === 'Reports') iconName = 'assessment';
          else if (route.name === 'Profile') iconName = 'person';
          return <MaterialIcons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#4CAF50',
        tabBarInactiveTintColor: '#999',
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: '#e0e0e0',
          paddingBottom: 8,
          paddingTop: 8,
          height: 60,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      })}
    >
      <Tab.Screen 
        name="Home" 
        component={HomeStack}
        options={{ tabBarLabel: 'Home' }}
      />
      <Tab.Screen 
        name="Search" 
        component={SearchStack}
        options={{ tabBarLabel: 'Search' }}
      />
      <Tab.Screen 
        name="Reports" 
        component={ReportsStack}
        options={{ tabBarLabel: 'Reports' }}
      />
      <Tab.Screen 
        name="Profile" 
        component={ProfileStack}
        options={{ tabBarLabel: 'Profile' }}
      />
    </Tab.Navigator>
  );
}
