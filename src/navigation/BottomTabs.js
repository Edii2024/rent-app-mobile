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
import SendInquiryScreen from '../screens/SendInquiryScreen';
import PaymentScreen from '../screens/PaymentScreen';
import ReportsScreen from '../screens/ReportsScreen';
import ProfileScreen from '../screens/ProfileScreen';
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
    <Stack.Screen name="PropertyList" component={HomeScreen} />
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
  </Stack.Navigator>
);

const ProfileStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="ProfileBase" component={ProfileScreen} />
    <Stack.Screen name="Nawec" component={SendInquiryScreen} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} />
    <Stack.Screen name="PlanSelection" component={PlanSelectionScreen} />
    <Stack.Screen name="PaymentWebView" component={PaymentWebViewScreen} />
    <Stack.Screen name="SubscriptionPayment" component={SubscriptionPaymentScreen} />
    <Stack.Screen name="AccountSettings" component={ProfileScreen} />
    <Stack.Screen name="MyProperties" component={MyPropertiesScreen} />
    <Stack.Screen name="AddProperty" component={AddPropertyScreen} />
    <Stack.Screen name="NotificationSettings" component={ProfileScreen} />
    <Stack.Screen name="HelpSupport" component={ProfileScreen} />
    <Stack.Screen name="PrivacyPolicy" component={ProfileScreen} />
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
          // Hide navigation bar
          await NavigationBar.setVisibilityAsync('hidden');
          // Set behavior to show temporarily when swiping
          await NavigationBar.setBehaviorAsync('inset-swipe');
          // Make status bar translucent
          StatusBar.setTranslucent(true);
          StatusBar.setBackgroundColor('transparent');
        } catch (error) {
          console.log('NavigationBar API not available:', error);
        }
      }
    };

    hideNavigationBar();

    // Cleanup function
    return () => {
      if (Platform.OS === 'android') {
        (async () => {
          try {
            await NavigationBar.setVisibilityAsync('visible');
          } catch (e) {
            // ignore
          }
        })();
      }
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
        tabBarStyle: { display: 'none' },
      })}
    >
      <Tab.Screen name="Home" component={HomeStack} />
      <Tab.Screen name="Search" component={SearchStack} />
      <Tab.Screen name="Reports" component={ReportsStack} />
      <Tab.Screen name="Profile" component={ProfileStack} />
    </Tab.Navigator>
  );
}
