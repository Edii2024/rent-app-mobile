import React, { useState, useEffect } from 'react';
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
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuthStore } from '../store';
import { subscriptionService } from '../services';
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

  useEffect(() => {
    checkExistingSubscription();
  }, []);

  const checkExistingSubscription = async () => {
    try {
      // Check if user already has an active subscription
      const currentSub = await subscriptionService.getCurrentSubscription();
      if (currentSub?.subscription && currentSub.subscription.status === 'active') {
        // User already has active subscription, go to Main
        setUser({
          ...user,
          subscription_plan: currentSub.subscription,
        });
        setLoading(false);
        return; // RootNavigator will automatically show Main
      }
      // No active subscription, load plans
      loadPlans();
    } catch (err) {
      // If error checking subscription, load plans anyway
      loadPlans();
    }
  };

  const loadPlans = async () => {
    try {
      const response = await subscriptionService.getPlans();
      setPlans(response.plans || []);
      setLoading(false);
    } catch (err) {
      console.error('Failed to load plans:', err);
      // Use mock data if backend is unavailable
      setPlans([]);
      setLoading(false);
      Alert.alert('Notice', 'Unable to load plans from server. Please ensure the backend is running.');
    }
  };

  const handleSubscribe = async (planId) => {
    try {
      if (!selectedPlan) {
        Alert.alert('Select a plan', 'Please select a subscription plan first');
        return;
      }

      setSubscribing(true);

      // Initiate payment (which will show ModemPay options)
      const response = await subscriptionService.initiateSubscriptionPayment({
        plan_id: selectedPlan.id,
        payment_method: 'modempay',
        phone: user?.phone || '',
      });

      // DEBUG: Log full raw response from backend for troubleshooting ModemPay mapping
      try {
        // eslint-disable-next-line no-console
        console.log('DEBUG: initiateSubscriptionPayment response:', response);
      } catch (e) {
        // ignore
      }

      // Normalize possible response shapes from backend / ModemPay
      const paymentUrl = response.payment_url || response.payment_link || response.data?.payment_link || response.data?.payment_url;
      const paymentId = response.payment_id || response.data?.payment_intent_id || response.data?.payment_id;
      const reference = response.reference || response.data?.reference || response.data?.metadata?.reference || response.data?.reference_id;

      if (paymentUrl) {
        // Quick-fix: open ModemPay checkout immediately (external browser) and
        // navigate to verification so app can verify when user returns.
        try {
          Linking.openURL(paymentUrl).catch(() => {});
        } catch (e) {
          // ignore
        }

        navigation.navigate('SubscriptionPayment', {
          paymentId,
          planId: selectedPlan.id,
          paymentUrl,
          reference,
          flow: 'subscription',
          paymentReference: reference,
        });
      } else if (response.subscription) {
        // Already activated (if they had a pending payment)
        const updatedUser = {
          ...user,
          subscription_plan: response.subscription,
        };
        setUser(updatedUser);

        Alert.alert('Success', 'Subscription activated!', [
          {
            text: 'Continue',
            onPress: () => {
              navigation.reset({
                index: 0,
                routes: [{ name: 'Main' }],
              });
            },
          },
        ]);
      }
    } catch (err) {
      Alert.alert('Subscription Failed', parseApiError(err));
    } finally {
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
              onPress={() => setSelectedPlan(plan)}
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
          onPress={() => handleSubscribe(selectedPlan?.id)}
          disabled={!selectedPlan || subscribing}
        >
          {subscribing ? (
            <ActivityIndicator color="white" />
          ) : (
            <>
              <MaterialIcons name="done-all" size={20} color="white" />
              <Text style={styles.subscribeButtonText}>
                Subscribe for GMD {selectedPlan?.price || '0'}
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
