import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  Text,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { propertyService } from '../services';

const subscriptionService = {
  checkStatus: async () => ({ has_active_subscription: false }),
  getPlans: async () => [],
  initiateSubscriptionPayment: async () => ({ success: false }),
  verifySubscriptionPayment: async () => ({ success: false }),
  activateSubscription: async () => ({}),
};
import { useFavoritesStore, useAuthStore } from '../store';
import PropertyCard from '../components/PropertyCard';
import ErrorMessage from '../components/ErrorMessage';
import BrowserTestButton from '../components/BrowserTestButton';
import TestNavigateButton from '../components/TestNavigateButton';
import { parseApiError } from '../utils/errorHandler';
import { navigateToPropertyDetail } from '../navigation/NavigationService';

const HomeScreen = ({ navigation, route }) => {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [needsSubscription, setNeedsSubscription] = useState(false);
  const [subscriptionInfo, setSubscriptionInfo] = useState(null);
  const favorites = useFavoritesStore((state) => state.favorites);
  const { user } = useAuthStore();

  // Handle return from payment - clear subscription state and reload
  useEffect(() => {
    if (route?.params?.fromPayment || route?.params?.refresh) {
      console.log('🔄 Returned from payment, clearing subscription cache and reloading');
      
      // CRITICAL: Clear all subscription-related state immediately
      setNeedsSubscription(false);
      setError(null);
      setSubscriptionInfo(null);
      
      // Clear subscription cache
      if (propertyService.clearSubscriptionCache) {
        propertyService.clearSubscriptionCache();
      }
      
      // Force check subscription status directly first
      const recheckSubscription = async () => {
        try {
          console.log('🔍 Forcing subscription status check after payment');
          const status = await propertyService.checkSubscriptionStatus();
          console.log('📊 Subscription status result:', status);
          
          if (status?.has_active_subscription) {
            console.log('✅ Active subscription found! Loading properties...');
            setNeedsSubscription(false);
            setSubscriptionInfo(status);
            setLoading(true);
            await loadProperties(route?.params?.filters || null);
          } else {
            console.warn('⚠️ No active subscription found after payment', status);
            // Still try to load properties - maybe there's a sync issue
            setLoading(true);
            await loadProperties(route?.params?.filters || null);
          }
        } catch (e) {
          console.error('❌ Failed to check subscription status:', e);
          // Try loading properties anyway
          setLoading(true);
          loadProperties(route?.params?.filters || null);
        }
      };
      
      recheckSubscription();
    }
  }, [route?.params?.fromPayment, route?.params?.refresh]);

  useEffect(() => {
    // Only attempt to load protected resources when the user is available.
    // This prevents unauthenticated 401 requests during app bootstrap.
    if (!user) {
      // Ensure UI shows login prompt instead of repeatedly hitting the API
      setLoading(false);
      setError('login_required');
      setProperties([]);
      return;
    }

    loadProperties(route?.params?.filters || null);
    // Reload when filters change (coming from Search screen) or when auth state changes
  }, [route?.params?.filters, user]);

  const loadProperties = async (incomingFilters = null) => {
    try {
      setError(null);
      const f = incomingFilters || {};

      // Map frontend filters to backend params
      const params = {
        per_page: 20,
        sort_by: f.sortBy || 'newest',
      };

      if (f.region) params.region = f.region;
      if (f.zoneType) params.zone_type = f.zoneType;
      if (f.minPrice) params.min_price = Number(f.minPrice);
      if (f.maxPrice) params.max_price = Number(f.maxPrice);
      if (f.bedrooms) params.bedrooms = f.bedrooms;
      if (f.propertyType) params.property_type = f.propertyType;
      if (f.furnishing) params.furnishing = f.furnishing;
      if (Array.isArray(f.amenities) && f.amenities.length) {
        params.amenities = f.amenities.join(',');
      }

      const response = await propertyService.getProperties(params);

      // Handle different response structures
      const propertiesData = response.data || response.properties || response || [];
      const propertiesArray = Array.isArray(propertiesData) ? propertiesData : [];

      setProperties(propertiesArray);
    } catch (err) {
      // Check if error is due to authentication / subscription requirement
      if (err.response?.status === 401 || err.response?.data?.requires_auth) {
        console.log('✋ Subscription required - checking latest subscription status');
        try {
          const status = await propertyService.checkSubscriptionStatus();
          setSubscriptionInfo(status);
          // If server reports active subscription, retry fetching properties
          if (status?.has_active_subscription) {
            console.log('✅ Server reports active subscription; retrying properties fetch');
            setNeedsSubscription(false);
            return loadProperties();
          }
        } catch (sErr) {
          console.warn('Failed to fetch subscription status', sErr);
        }

        setNeedsSubscription(true);
        setError(null);
      } else if (err.response?.status === 401 || err.response?.data?.requires_auth) {
        console.log('🔐 Login required');
        setError('login_required');
      } else {
        const errorMessage = parseApiError(err);
        console.error('❌ Error loading properties:', errorMessage);
        setError(errorMessage);
      }
      // Set empty array on error to prevent undefined issues
      setProperties([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadProperties();
  };

  const handlePropertyPress = (action, propertyOrId) => {
    try {
      // If action is 'pay', propertyOrId is expected to be the property object
      if (action === 'pay') {
        const property = propertyOrId;
        if (!property || !property.id || !property.monthly_rent) return;
        // Route to PayRentInput via Main->Home as other screens expect
        navigation.getParent?.()?.navigate?.('Main', { screen: 'Home', params: { screen: 'PayRentInput', params: {
          propertyId: property.id,
          amount: property.monthly_rent,
          propertyName: property.property_type + ' - ' + (property.address || property.location_zone?.zone_name || ''),
          dueDate: '',
          period: '',
        } } });
        return;
      }

      // If action is 'view', the second arg is the property object
      if (action === 'view') {
        const property = propertyOrId;
        const id = property?.id;
        if (!id) return;

        // First try navigating via parent (Main -> root) which reaches top-level screens
        try {
          navigation.getParent?.()?.navigate?.('PropertyDetail', { id });
          return;
        } catch (e) {}

        // Try direct navigate from this navigator (may work if route exposed)
        try {
          navigation.navigate('PropertyDetail', { id });
          return;
        } catch (e) {}

        // Final fallback: use centralized helper
        navigateToPropertyDetail(id, 'Home');
        return;
      }

      // Otherwise allow callers to pass id directly as first param
      const id = typeof action === 'number' || (typeof action === 'string' && action.trim() !== '') ? action : propertyOrId;
      if (!id) return;
      navigateToPropertyDetail(id, 'Home');
    } catch (err) {
      console.error('Navigation error to PropertyDetail:', err);
    }
  };

  const handleFavoritePress = (propertyId) => {
    // Toggle favorite logic
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading properties...</Text>
      </View>
    );
  }

  if (needsSubscription) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.lockIcon}>🔒</Text>
        <Text style={styles.subscriptionTitle}>Subscription Required</Text>
        <Text style={styles.subscriptionMessage}>
          Subscribe to access property listings and find your perfect home in The Gambia.
        </Text>
        <TouchableOpacity
          style={styles.subscribeButton}
          onPress={() => navigation.navigate('PlanSelection')}
        >
          <Text style={styles.subscribeButtonText}>View Subscription Plans</Text>
        </TouchableOpacity>
        {subscriptionInfo && subscriptionInfo.last_subscription ? (
          <Text style={{ marginTop: 12, color: '#666' }}>
            Last plan: {subscriptionInfo.last_subscription.plan_name} — expired on {new Date(subscriptionInfo.last_subscription.end_date).toDateString()}
          </Text>
        ) : null}
        <TouchableOpacity
          style={styles.retryButton}
          onPress={async () => {
            // When the user says they've subscribed, aggressively re-check
            console.log('🔄 User clicked "I Already Subscribed" - forcing refresh');
            
            // Clear cache first
            if (propertyService.clearSubscriptionCache) {
              propertyService.clearSubscriptionCache();
            }
            
            try {
              console.log('✋ Re-checking subscription status (user requested)');
              const status = await propertyService.checkSubscriptionStatus();
              console.log('📊 Subscription check result:', status);
              
              if (status && status.has_active_subscription) {
                console.log('✅ Found active subscription!');
                setNeedsSubscription(false);
                setSubscriptionInfo(status);
                setLoading(true);
                await loadProperties();
                return;
              } else {
                console.warn('⚠️ Still no active subscription found:', status);
              }
            } catch (e) {
              console.warn('Failed to re-check subscription status:', e);
            }

            // Fallback: try loading properties which will trigger the existing check
            console.log('🔄 Attempting to load properties anyway...');
            setNeedsSubscription(false);
            setLoading(true);
            loadProperties();
          }}
        >
          <Text style={styles.retryButtonText}>I Already Subscribed</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (error === 'login_required') {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.subscriptionTitle}>Login Required</Text>
        <Text style={styles.subscriptionMessage}>
          Please login to access property listings.
        </Text>
        <TouchableOpacity
          style={styles.subscribeButton}
          onPress={async () => {
            try {
              const logout = useAuthStore.getState().logout;
              if (typeof logout === 'function') await logout();
            } catch (e) {
              console.warn('Failed to clear auth state', e);
            }
          }}
        >
          <Text style={styles.subscribeButtonText}>Go to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={loadProperties}
        style={styles.container}
      />
    );
  }

  return (
    <View style={styles.container}>
      <BrowserTestButton />
      <TestNavigateButton navigation={navigation} propertyId={properties?.[0]?.id} />
      <FlatList
        data={properties}
        renderItem={({ item }) => (
          <PropertyCard
            property={item}
            onPress={(action, propertyOrId) => handlePropertyPress(action, propertyOrId ?? item)}
            isFavorite={favorites.includes(item.id)}
            onFavoritePress={handleFavoritePress}
          />
        )}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#4CAF50']}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No properties found</Text>
            <Text style={styles.emptySubtext}>
              Check back later for new listings
            </Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  listContent: {
    padding: 16,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
  },
  lockIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  subscriptionTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
    textAlign: 'center',
  },
  subscriptionMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 32,
    lineHeight: 22,
  },
  subscribeButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 8,
    marginBottom: 12,
  },
  subscribeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  retryButton: {
    backgroundColor: 'transparent',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  retryButtonText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default HomeScreen;
