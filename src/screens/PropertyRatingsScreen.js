import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store';
import RatingComponent from '../components/RatingComponent';
import RatingDisplay from '../components/RatingDisplay';
import { submitRating, getPropertyRatings, getMyRating } from '../services/ratingService';

const PropertyRatingsScreen = ({ route, navigation }) => {
  const { propertyId, propertyTitle } = route.params || {};
  const { user } = useAuthStore();
  const [ratings, setRatings] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalRatings, setTotalRatings] = useState(0);
  const [myRating, setMyRating] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showRatingForm, setShowRatingForm] = useState(false);
  const [error, setError] = useState(null);

  const isTenant = user?.role?.toLowerCase() === 'tenant';

  useEffect(() => {
    if (propertyId) {
      loadRatings();
    }
  }, [propertyId, user]);

  const loadRatings = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load all ratings
      const ratingsResponse = await getPropertyRatings(propertyId);
      if (ratingsResponse.success && ratingsResponse.data) {
        setRatings(ratingsResponse.data.ratings || []);
        setAverageRating(ratingsResponse.data.meta?.average_rating || 0);
        setTotalRatings(ratingsResponse.data.meta?.total_ratings || 0);
      } else if (!ratingsResponse.success) {
        console.warn('Failed to load ratings:', ratingsResponse.error);
      }

      // Load user's rating if tenant and authenticated
      const currentUserIsTenant = user?.role?.toLowerCase() === 'tenant';
      if (currentUserIsTenant && user) {
        const myRatingResponse = await getMyRating(propertyId);
        if (myRatingResponse.success) {
          // Handle both data structures: data.rating and data.data.rating
          const rating = myRatingResponse.data?.rating || myRatingResponse.data?.data?.rating || null;
          setMyRating(rating);
        }
      }
    } catch (error) {
      console.error('Load ratings error:', error);
      setError('Failed to load ratings. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadRatings();
    setRefreshing(false);
  };

  const handleSubmitRating = async (rating, review) => {
    console.log('handleSubmitRating called:', { rating, review, isTenant, user: user?.role });
    
    if (!isTenant) {
      Alert.alert('Not Allowed', 'Only tenants can rate properties.');
      return;
    }

    try {
      setSubmitting(true);
      const response = await submitRating(propertyId, rating, review);
      console.log('Submit rating response:', response);

      if (response.success) {
        Alert.alert(
          'Success',
          myRating ? 'Rating updated successfully!' : 'Rating submitted successfully!',
          [
            {
              text: 'OK',
              onPress: () => {
                setShowRatingForm(false);
                loadRatings(); // Reload ratings to show updated data
              },
            },
          ]
        );
      } else {
        console.error('Submit rating failed:', response.error);
        Alert.alert('Error', response.error || 'Failed to submit rating');
      }
    } catch (error) {
      console.error('Submit rating exception:', error);
      Alert.alert('Error', 'An unexpected error occurred');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleRatingForm = () => {
    if (!isTenant) {
      Alert.alert('Not Allowed', 'Only tenants can rate properties.');
      return;
    }
    setShowRatingForm(!showRatingForm);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {propertyTitle || 'Property Ratings'}
          </Text>
          <View style={styles.placeholder} />
        </View>

        {/* Error Message */}
        {error && (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={20} color="#f44336" />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={loadRatings} style={styles.retryButton}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Tenant Rating Form */}
        {isTenant && (
          <View style={styles.section}>
            {!showRatingForm && !myRating && (
              <TouchableOpacity style={styles.rateButton} onPress={toggleRatingForm}>
                <Ionicons name="star" size={20} color="#fff" />
                <Text style={styles.rateButtonText}>Rate this Property</Text>
              </TouchableOpacity>
            )}

            {!showRatingForm && myRating && (
              <TouchableOpacity style={styles.editButton} onPress={toggleRatingForm}>
                <Ionicons name="create" size={20} color="#4CAF50" />
                <Text style={styles.editButtonText}>Edit Your Rating</Text>
              </TouchableOpacity>
            )}

            {showRatingForm && (
              <View style={styles.ratingFormContainer}>
                <RatingComponent
                  propertyId={propertyId}
                  initialRating={myRating?.rating || 0}
                  initialReview={myRating?.review || ''}
                  onSubmit={handleSubmitRating}
                  isLoading={submitting}
                />
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={toggleRatingForm}
                  disabled={submitting}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Ratings Display */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>All Ratings & Reviews</Text>
          <RatingDisplay
            ratings={ratings}
            averageRating={averageRating}
            totalRatings={totalRatings}
            loading={loading}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginHorizontal: 10,
  },
  placeholder: {
    width: 34,
  },
  section: {
    padding: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  rateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    padding: 15,
  },
  rateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  editButtonText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  ratingFormContainer: {
    backgroundColor: '#fff',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffebee',
    padding: 12,
    marginHorizontal: 15,
    marginTop: 10,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  errorText: {
    flex: 1,
    color: '#c62828',
    fontSize: 14,
    marginLeft: 10,
  },
  retryButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#f44336',
    borderRadius: 4,
  },
  retryText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
});

export default PropertyRatingsScreen;
