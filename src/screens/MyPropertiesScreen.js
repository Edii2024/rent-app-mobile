import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { propertyPostingService } from '../services';
const subscriptionService = { checkStatus: async () => ({ has_active_subscription: false }) };
import { useAuthStore } from '../store';
import PropertyCard from '../components/PropertyCard';
import ErrorMessage from '../components/ErrorMessage';
import { navigateToPropertyDetail, navigate, isReadyRef } from '../navigation/NavigationService';
import api from '../services/api';
import PropertyLimitProgress from '../components/PropertyLimitProgress';
import UpgradePromptModal from '../components/UpgradePromptModal';

const MyPropertiesScreen = ({ navigation }) => {
  const { user } = useAuthStore();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  
  // Property limit states
  const [propertyLimits, setPropertyLimits] = useState(null);
  const [loadingLimits, setLoadingLimits] = useState(true);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const fetchData = async () => {
    if (!user?.role) return;
    try {
      setError(null);
      
      // Fetch both properties and limits in parallel
      const [propertiesResponse, limitsResponse] = await Promise.all([
        propertyPostingService.getUserProperties(),
        api.get('/properties/plan-limits').catch(() => null),
      ]);
      
      const items = propertiesResponse?.data || propertiesResponse?.properties || propertiesResponse || [];
      setProperties(Array.isArray(items) ? items : []);
      
      if (limitsResponse?.data?.success) {
        setPropertyLimits(limitsResponse.data);
      }
    } catch (err) {
      // Check if error is due to subscription requirement
      if (err.response?.status === 401 || err.response?.data?.requires_auth) {
        setError('subscription_required');
      } else {
        setError('Failed to load your listings');
      }
      console.error('My properties error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingLimits(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleCardPress = (action, propertyOrId) => {
    if (action === 'pay') {
      // Only allow payment if property is valid and has rent info
      if (!propertyOrId || !propertyOrId.id || !propertyOrId.monthly_rent) {
        Alert.alert('Error', 'This property is missing rent details.');
        return;
      }
      // First capture amount and due date, then navigate to PayRentInput.
      // PayRentInput lives under the Home stack, so route via Main->Home->PayRentInput.
      const params = {
        propertyId: propertyOrId.id,
        amount: propertyOrId.monthly_rent,
        propertyName: propertyOrId.property_type + ' - ' + (propertyOrId.address || propertyOrId.location_zone?.zone_name || ''),
        dueDate: '',
        period: '',
      };

      try {
        navigation.getParent?.()?.navigate?.('Main', { screen: 'Home', params: { screen: 'PayRentInput', params } });
        return;
      } catch (e) {}

      try {
        navigation.navigate('Main', { screen: 'Home', params: { screen: 'PayRentInput', params } });
        return;
      } catch (e) {}

      try {
        if (isReadyRef.current) {
          navigate('Main', { screen: 'Home', params: { screen: 'PayRentInput', params } });
          return;
        }
      } catch (e) {}

      Alert.alert('Navigation error', 'Unable to open payment input screen.');
    } else {
      try {
        const id = propertyOrId?.id ?? propertyOrId;
        navigateToPropertyDetail(id, 'Home');
      } catch (err) {
        console.error('Navigation error to PropertyDetail:', err);
      }
    }
  };

  const handleEdit = (property) => {
    navigation.navigate('AddProperty', { property });
  };

  const handleDelete = (property) => {
    Alert.alert(
      'Delete property',
      'Are you sure you want to delete this listing?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeletingId(property.id);
              await propertyPostingService.deleteProperty(property.id);
              setProperties((prev) => prev.filter((p) => p.id !== property.id));
              
              // Refresh limits after deletion
              fetchData();
            } catch (err) {
              Alert.alert('Error', 'Failed to delete property');
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  const handleAddProperty = () => {
    // Check if user can post before navigating
    if (propertyLimits && !propertyLimits.can_post) {
      setShowUpgradeModal(true);
      return;
    }
    navigation.navigate('AddProperty');
  };

  if (!user?.role || user.role !== 'landlord') {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.title}>Landlord access required</Text>
        <Text style={styles.subtitle}>
          Only landlord accounts can view and manage properties.
        </Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.subtitle}>Loading your properties...</Text>
      </View>
    );
  }

  if (error === 'subscription_required') {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorIcon}>🔒</Text>
        <Text style={styles.title}>Subscription Required</Text>
        <Text style={styles.subscriptionMessage}>
          You need to subscribe to a plan before you can access your property listings and post properties.
        </Text>
        <TouchableOpacity
          style={styles.subscribeButton}
          onPress={() => navigation.navigate('PlanSelection')}
        >
          <Text style={styles.subscribeButtonText}>View Subscription Plans</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={fetchData}
        >
          <Text style={styles.retryButtonText}>I Already Subscribed - Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={fetchData}
        style={styles.container}
      />
    );
  }

  return (
    <View style={styles.container}>
      {/* Property Limit Progress at the top (landlords only) */}
      {!loadingLimits && propertyLimits && user?.role === 'landlord' && (
        <PropertyLimitProgress
          current={propertyLimits.current_listings || 0}
          max={propertyLimits.max_listings || 0}
          planName={propertyLimits.plan_name || 'No Plan'}
          userType={user?.role || 'landlord'}
          onRefresh={fetchData}
        />
      )}

      {/* Upgrade Modal */}
      <UpgradePromptModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        currentPlan={{ name: propertyLimits?.plan_name || 'Basic Plan' }}
        currentCount={propertyLimits?.current_listings || 0}
        maxAllowed={propertyLimits?.max_listings || 0}
      />

      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>My Properties</Text>
          <Text style={styles.subtitle}>Manage and track your listed properties.</Text>
        </View>
        <TouchableOpacity
          style={[
            styles.addButton,
            propertyLimits && !propertyLimits.can_post && styles.addButtonDisabled
          ]}
          onPress={handleAddProperty}
        >
          <Text style={styles.addButtonText}>
            {propertyLimits && !propertyLimits.can_post ? 'Limit' : 'Add'}
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={properties}
        keyExtractor={(item) => item.id?.toString()}
        renderItem={({ item }) => (
          <View style={styles.cardWrapper}>
            <PropertyCard
              property={item}
              onPress={(action, propertyOrId) => handleCardPress(action, propertyOrId ?? item)}
              isFavorite={false}
              onFavoritePress={() => {}}
            />
            <View style={styles.actionsRow}>
              <TouchableOpacity style={styles.actionButton} onPress={() => handleEdit(item)}>
                <Text style={styles.actionText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, styles.deleteButton]}
                onPress={() => handleDelete(item)}
                disabled={deletingId === item.id}
              >
                <Text style={styles.actionText}>{deletingId === item.id ? 'Deleting...' : 'Delete'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No properties yet</Text>
            <Text style={styles.emptySubtitle}>Tap Add to create your first listing.</Text>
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
  center: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
  },
  addButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonDisabled: {
    backgroundColor: '#ccc',
    opacity: 0.7,
  },
  addButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  cardWrapper: {
    marginBottom: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#E8F5E9',
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  deleteButton: {
    backgroundColor: '#FFEBEE',
    borderColor: '#FFCDD2',
  },
  actionText: {
    color: '#2E7D32',
    fontWeight: '700',
    fontSize: 12,
  },
  empty: {
    padding: 32,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#777',
  },
  errorIcon: {
    fontSize: 64,
    marginBottom: 16,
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

export default MyPropertiesScreen;
