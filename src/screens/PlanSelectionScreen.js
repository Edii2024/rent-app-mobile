import React, { useState, useEffect } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import openUrlWithFallback from '../utils/openUrlWithFallback';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuthStore } from '../store';
import { subscriptionService, subscriptionPaymentService } from '../services';
import { navigate, isReadyRef } from '../navigation/NavigationService';
import { parseApiError } from '../utils/errorHandler';

const PlanSelectionScreen = ({ navigation }) => {
  const [plans, setPlans] = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState(false);
  const { user, setUser } = useAuthStore((state) => ({
    user: state.user,
    setUser: state.setUser,
  }));

  const [customerType, setCustomerType] = useState(user?.role === 'landlord' ? 'landlord' : 'tenant');
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    checkExistingSubscription();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  const checkExistingSubscription = async () => {
    try {
      // Check if user already has an active subscription
      const currentSub = await subscriptionService.getCurrentSubscription();
      const subscriptionObj = currentSub?.data || currentSub?.subscription || currentSub || null;
      if (subscriptionObj && subscriptionObj.status === 'active') {
        // User already has active subscription, go to Main
        setUser({
          ...user,
          subscription_plan: subscriptionObj,
        });
        setLoading(false);
        return; // RootNavigator will automatically show Main
      }
      // No active subscription, load plans for current customer type
      loadPlans(customerType);
    } catch (err) {
      // If error checking subscription, load plans anyway
      loadPlans(customerType);
    }
  };

  const loadPlans = async (type = customerType) => {
    try {
      const response = await subscriptionService.getPlans({ customer_type: type });
      setPlans(response.plans || response.data?.plans || []);
      setLoading(false);
    } catch (err) {
      console.error('Failed to load plans:', err);
      // Use mock data if backend is unavailable
      setPlans([]);
      setLoading(false);
      Alert.alert('Notice', 'Unable to load plans from server. Please ensure the backend is running.');
    }
  };

  // Change customer type (tenant / landlord) and reload plans
  const handleCustomerTypeChange = (type) => {
    if (type === customerType) return;
    setCustomerType(type);
    setLoading(true);
    setPlans([]);
    loadPlans(type);
  };

  const handleSubscribe = async () => {
    console.log('=== SUBSCRIBE BUTTON CLICKED ===');
    
    if (!selectedPlan) {
      Alert.alert('Select a plan', 'Please select a subscription plan first');
      return;
    }

    // Require phone for ModemPay flow
    if (!user?.phone || String(user.phone).trim() === '') {
      const navigateToProfile = () => {
        try {
          if (isReadyRef.current) {
            navigate('Main', { screen: 'Profile' });
            return;
          }

          if (navigation && typeof navigation.navigate === 'function') {
            navigation.navigate('Profile');
            return;
          }

          let attempts = 0;
          const maxAttempts = 8;
          const interval = setInterval(() => {
            attempts += 1;
            if (isReadyRef.current) {
              navigate('Main', { screen: 'Profile' });
              clearInterval(interval);
            } else if (navigation && typeof navigation.navigate === 'function') {
              navigation.navigate('Profile');
              clearInterval(interval);
            } else if (attempts >= maxAttempts) {
              clearInterval(interval);
            }
          }, 300);
        } catch (e) {
          console.warn('Failed to navigate to Profile', e?.message || e);
        }
      };

      Alert.alert(
        'Phone Required',
        'A phone number is required to pay with ModemPay. Please add your phone number to your profile.',
        [
          { text: 'Update Profile', onPress: navigateToProfile },
          { text: 'Cancel', style: 'cancel' },
        ]
      );

      return;
    }

    try {
      setSubscribing(true);
      console.log('🟢 Calling API for plan:', selectedPlan.id);

      // 1. Use subscriptionPaymentService helper to initiate ModemPay flow
      const init = await subscriptionPaymentService.processModemPayPayment(selectedPlan.id, user?.phone || '');

      console.log('✅ processModemPayPayment result:', init);

      if (!init || !init.success) {
        if (init && init.alreadyPaid) {
          // If backend says user already has an active subscription, update local user and redirect
          try {
            if (init.subscription) {
              setUser({
                ...user,
                subscription_plan: init.subscription,
                subscription: init.subscription,
              });
            }
          } catch (e) {
            // ignore store update errors
          }

              const navigateToProperties = () => {
                try {
                  if (isReadyRef.current) {
                    navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
                    return;
                  }

                  if (navigation && typeof navigation.navigate === 'function') {
                    navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
                    return;
                  }

                  let attempts = 0;
                  const maxAttempts = 8;
                  const interval = setInterval(() => {
                    attempts += 1;
                    if (isReadyRef.current) {
                      navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
                      clearInterval(interval);
                    } else if (navigation && typeof navigation.navigate === 'function') {
                      navigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } });
                      clearInterval(interval);
                    } else if (attempts >= maxAttempts) {
                      clearInterval(interval);
                    }
                  }, 300);
                } catch (err) {
                  console.warn('Navigation fallback failed', err?.message || err);
                }
              };

          Alert.alert('Already Subscribed', init.message || 'You already have an active subscription', [
            { text: 'OK', onPress: navigateToProperties },
          ]);

          return;
        }

        Alert.alert('Error', init?.error || 'Unable to initiate payment');
        return;
      }

      const paymentUrl = init.paymentUrl || init.payment?.payment_url || init.payment?.paymentUrl;
      const reference = init.reference || init.payment?.reference || init.payment?.payment_reference;
      const paymentId = init.paymentId || init.payment?.payment_id || init.payment?.id;

      if (!paymentUrl) {
        Alert.alert('Error', 'Payment URL missing from provider response');
        return;
      }

      // Prefer in-app WebView when navigationRef is ready; otherwise open in external browser.
      // Use a short retry loop for navigator readiness to avoid navigation initialization errors.
      const tryNavigate = async () => {
        try {
          const maxAttempts = 6;
          const delayMs = 300;
          let attempt = 0;

          while (attempt < maxAttempts) {
            try {
              if (isReadyRef.current) {
                navigate('SubscriptionPayment', {
                  paymentUrl,
                  paymentId,
                  reference,
                  planId: selectedPlan.id,
                  amount: init.payment?.amount || selectedPlan.price,
                  currency: init.payment?.currency || 'GMD',
                  flow: 'subscription',
                });
                return;
              }
            } catch (e) {
              // ignore and retry
            }

            // wait a bit then retry
            // eslint-disable-next-line no-await-in-loop
            await new Promise((res) => setTimeout(res, delayMs));
            attempt += 1;
          }

          // If navigator never became ready, open external browser as a reliable fallback
          await openUrlWithFallback(paymentUrl);
        } catch (err) {
          console.warn('Navigation fallback failed, opening URL externally', err?.message || err);
          try { Linking.openURL(paymentUrl).catch(() => {}); } catch (_) {}
        }
      };

      await tryNavigate();

    } catch (err) {
      console.log('❌ ERROR in handleSubscribe:', err);
      console.log('Error response:', err.response?.data);
      console.log('Error message:', err.message);
      
      Alert.alert('Subscription Failed', parseApiError(err));
    } finally {
      console.log('=== SUBSCRIBE PROCESS COMPLETE ===');
      setSubscribing(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading plans...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <MaterialIcons name="card-membership" size={48} color="#4CAF50" />
          <Text style={styles.title}>Choose Your Plan</Text>
          <Text style={styles.subtitle}>
            Select a subscription plan to start posting properties
          </Text>
        </View>

        {/* Debug test button */}
        {__DEV__ && (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginBottom: 12 }}>
              <TouchableOpacity
                onPress={() => handleCustomerTypeChange('tenant')}
                style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: customerType === 'tenant' ? '#4CAF50' : '#eee' }}
              >
                <Text style={{ color: customerType === 'tenant' ? 'white' : '#333' }}>Tenant</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleCustomerTypeChange('landlord')}
                style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: customerType === 'landlord' ? '#4CAF50' : '#eee' }}
              >
                <Text style={{ color: customerType === 'landlord' ? 'white' : '#333' }}>Landlord</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={{
                backgroundColor: '#007AFF',
                paddingVertical: 10,
                paddingHorizontal: 16,
                borderRadius: 8,
                alignSelf: 'center',
                marginVertical: 12,
              }}
              onPress={() => {
                const testPaymentUrl = 'https://test.checkout.modempay.com/b04689bc-33f8-4c11-8554-a7768056545b?token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc1B1YmxpYyI6ZmFsc2UsImlhdCI6MTc2ODAwODQ2MywiZXhwIjoxNzY4MDA5MDYzfQ.4nwTLHCeBeb1ETAHT298e7lvl5OokN036e24rXAzPLA';
                navigation.navigate('SubscriptionPayment', {
                  paymentUrl: testPaymentUrl,
                  paymentId: 246,
                  reference: 'b04689bc-33f8-4c11-8554-a7768056545b',
                  planId: selectedPlan?.id || 10,
                  amount: '50.00',
                  currency: 'GMD',
                });
              }}
            >
              <Text style={{ color: 'white', fontWeight: '700' }}>TEST: Open Payment WebView</Text>
            </TouchableOpacity>

            {/* Emergency debug button */}
            <TouchableOpacity
              style={{
                backgroundColor: 'orange',
                paddingVertical: 10,
                paddingHorizontal: 16,
                borderRadius: 8,
                alignSelf: 'center',
                marginVertical: 12,
              }}
              onPress={() => {
                console.log('=== EMERGENCY DEBUG ===');
                console.log('1. Navigation object exists:', !!navigation);
                console.log('2. Selected plan:', selectedPlan);
                console.log('3. Platform:', Platform.OS);
                
                if (selectedPlan) {
                  console.log('4. Selected plan ID:', selectedPlan.id);
                  console.log('5. Selected plan price:', selectedPlan.price);
                }
              }}
            >
              <Text style={{ color: 'white', fontWeight: '700' }}>DEBUG: Check State</Text>
            </TouchableOpacity>
          </>
        )}

        {/* Plans Grid */}
        <View style={styles.plansContainer}>
          {plans.map((plan) => (
            <TouchableOpacity
              key={plan.id}
              style={[
                styles.planCard,
                selectedPlan?.id === plan.id && styles.planCardSelected,
                plan.is_popular && styles.planCardPopular,
              ]}
              onPress={() => {
                console.log('Plan selected:', plan.id);
                setSelectedPlan(plan);
              }}
              disabled={subscribing}
            >
              {plan.is_popular && (
                <View style={styles.popularBadge}>
                  <Text style={styles.popularBadgeText}>POPULAR</Text>
                </View>
              )}

              <View style={styles.planHeader}>
                <View>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text style={styles.planType}>{plan.description}</Text>
                </View>
                <View style={styles.checkboxContainer}>
                  <MaterialIcons
                    name={
                      selectedPlan?.id === plan.id
                        ? 'radio-button-checked'
                        : 'radio-button-unchecked'
                    }
                    size={28}
                    color={
                      selectedPlan?.id === plan.id ? '#4CAF50' : '#ddd'
                    }
                  />
                </View>
              </View>

              <View style={styles.priceContainer}>
                <Text style={styles.price}>GMD {plan.price}</Text>
                <Text style={styles.billingPeriod}>per {plan.billing_period}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.featuresContainer}>
                {Array.isArray(plan.features) && plan.features.length > 0 ? (
                  plan.features.map((feature, index) => (
                    <View key={index} style={styles.feature}>
                      <MaterialIcons
                        name="check-circle"
                        size={18}
                        color="#4CAF50"
                        style={styles.featureIcon}
                      />
                      <Text style={styles.featureText}>{feature}</Text>
                    </View>
                  ))
                ) : (
                  <>
                    <View style={styles.feature}>
                      <MaterialIcons
                        name="check-circle"
                        size={18}
                        color="#4CAF50"
                        style={styles.featureIcon}
                      />
                      <Text style={styles.featureText}>
                        {plan.max_listings || plan.max_properties || 0} property listings
                      </Text>
                    </View>
                    <View style={styles.feature}>
                      <MaterialIcons
                        name="check-circle"
                        size={18}
                        color="#4CAF50"
                        style={styles.featureIcon}
                      />
                      <Text style={styles.featureText}>
                        Area coverage: {plan.area_coverage}
                      </Text>
                    </View>
                    <View style={styles.feature}>
                      <MaterialIcons
                        name="check-circle"
                        size={18}
                        color="#4CAF50"
                        style={styles.featureIcon}
                      />
                      <Text style={styles.featureText}>
                        Support: {plan.support_level || 'Email'}
                      </Text>
                    </View>
                    {plan.featured_listing && (
                      <View style={styles.feature}>
                        <MaterialIcons
                          name="check-circle"
                          size={18}
                          color="#4CAF50"
                          style={styles.featureIcon}
                        />
                        <Text style={styles.featureText}>
                          Featured listings
                        </Text>
                      </View>
                    )}
                  </>
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Plan Details */}
        {selectedPlan && (
          <View style={styles.detailsBox}>
            <Text style={styles.detailsTitle}>Plan Details</Text>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Max Listings:</Text>
              <Text style={styles.detailValue}>{selectedPlan.max_listings}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Area Coverage:</Text>
              <Text style={styles.detailValue}>{selectedPlan.area_coverage}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Renewal:</Text>
              <Text style={styles.detailValue}>{selectedPlan.billing_period}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Price:</Text>
              <Text style={styles.detailValue}>GMD {selectedPlan.price}</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Subscribe Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.subscribeButton,
            (!selectedPlan || subscribing) && styles.subscribeButtonDisabled,
          ]}
          onPress={handleSubscribe}
          disabled={!selectedPlan || subscribing}
        >
          {subscribing ? (
            <ActivityIndicator color="white" />
          ) : (
            <>
              <MaterialIcons name="done-all" size={20} color="white" />
              <Text style={styles.subscribeButtonText}>
                {`Subscribe for GMD ${selectedPlan?.price || '0.00'}`}
              </Text>
            </>
          )}
        </TouchableOpacity>
        <Text style={styles.footerText}>
          You can change your plan anytime
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    paddingBottom: 100,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#333',
    marginTop: 12,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  plansContainer: {
    gap: 16,
    marginBottom: 20,
  },
  planCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    borderWidth: 2,
    borderColor: '#eee',
    position: 'relative',
  },
  planCardSelected: {
    borderColor: '#4CAF50',
    backgroundColor: '#f1f8f6',
  },
  planCardPopular: {
    borderColor: '#FFB300',
  },
  popularBadge: {
    position: 'absolute',
    top: -12,
    right: 16,
    backgroundColor: '#FFB300',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  popularBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: 'white',
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  planName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  planType: {
    fontSize: 12,
    color: '#999',
  },
  checkboxContainer: {
    padding: 4,
  },
  priceContainer: {
    marginBottom: 16,
  },
  price: {
    fontSize: 24,
    fontWeight: '700',
    color: '#4CAF50',
  },
  billingPeriod: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#eee',
    marginVertical: 16,
  },
  featuresContainer: {
    gap: 12,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureIcon: {
    marginRight: 2,
  },
  featureText: {
    fontSize: 13,
    color: '#666',
    flex: 1,
  },
  detailsBox: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  detailsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  detailLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 12,
    color: '#333',
    fontWeight: '600',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  subscribeButton: {
    backgroundColor: '#4CAF50',
    height: 48,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  subscribeButtonDisabled: {
    backgroundColor: '#a5d6a7',
  },
  subscribeButtonText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '700',
  },
  footerText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
});

export default PlanSelectionScreen;