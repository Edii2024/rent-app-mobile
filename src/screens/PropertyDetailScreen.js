import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  FlatList,
  Linking,
  Share,
  Alert,
  Platform,
  Animated,
  Dimensions,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { MaterialIcons } from '@expo/vector-icons';
import { propertyService, paymentService } from '../services';
import { useFavoritesStore, useAuthStore } from '../store';
import { navigate, isReadyRef } from '../navigation/NavigationService';

// Conditionally import MapView only for native platforms
let MapView, Marker;
if (Platform.OS !== 'web') {
  try {
    const Maps = require('react-native-maps');
    MapView = Maps.default;
    Marker = Maps.Marker;
  } catch (e) {
    console.warn('react-native-maps not available');
  }
}

const PropertyDetailScreen = ({ route, navigation }) => {
  const { id } = route.params || {};
  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [error, setError] = useState(null);
  const favorites = useFavoritesStore((state) => state.favorites);
  const addFavorite = useFavoritesStore((state) => state.addFavorite);
  const removeFavorite = useFavoritesStore((state) => state.removeFavorite);
  const { user } = useAuthStore();
  const imageScrollRef = useRef(null);

  const isFavorite = favorites.includes(id);

  // Animated floating bar state (hooks must run unconditionally)
  const translateY = useRef(new Animated.Value(0)).current; // 0 = visible, positive = hidden
  const lastScrollY = useRef(0);

  // Image carousel refs - must be declared before any returns
  const onImageViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      setActiveImageIndex(viewableItems[0].index || 0);
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const handleShowBar = () => {
    Animated.timing(translateY, { toValue: 0, duration: 220, useNativeDriver: true }).start();
  };

  const handleHideBar = () => {
    Animated.timing(translateY, { toValue: 120, duration: 220, useNativeDriver: true }).start();
  };

  const onScroll = (e) => {
    const y = e.nativeEvent.contentOffset.y;
    const delta = y - lastScrollY.current;
    // scroll down -> hide, scroll up -> show
    if (delta > 6) {
      handleHideBar();
    } else if (delta < -6) {
      handleShowBar();
    }
    lastScrollY.current = y;
  };

  useEffect(() => {
    if (!id) {
      Alert.alert(
        'Error',
        'Property not found. Please try again.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
      return;
    }
    loadPropertyDetails();
  }, [id]);

  const loadPropertyDetails = async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      setError(null);
      const data = await propertyService.getProperty(id);
      setProperty(data);
    } catch (error) {
      console.error('Property details error:', error);
      
      // Check for specific error types
      const errorMsg = error.response?.data?.message || error.message;
      const statusCode = error.response?.status;
      
      let title = 'Error';
      let message = 'Failed to load property details';
      
      if (statusCode === 401) {
        title = 'Not Logged In';
        message = 'Please log in to view property details.';
      } else if (statusCode === 402 || errorMsg?.includes('subscription')) {
        title = 'Subscription Required';
        message = 'You need an active subscription to view property details. Please subscribe to continue.';
      } else if (errorMsg) {
        message = errorMsg;
      }
      
      setError({ title, message, statusCode });
      
      Alert.alert(title, message, [
        { text: 'Go Back', onPress: () => navigation.goBack() },
        ...(statusCode === 402 ? [{ text: 'Subscribe', onPress: () => navigate('Subscription') }] : [])
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleFavorite = () => {
    if (isFavorite) {
      removeFavorite(id);
    } else {
      addFavorite(id);
    }
  };

  // Get property data safely
  const prop = property?.data ?? property ?? {};
  const title = prop.title || 'Property';

  const handleContactLandlord = () => {
    const phone = prop.landlord_info?.phone || property?.landlord_info?.phone;
    if (phone) {
      Linking.openURL(`tel:${phone}`);
    }
  };

  const handleWhatsApp = () => {
    const phone = prop.landlord_info?.phone || property?.landlord_info?.phone;
    if (phone) {
      const message = `Hi, I'm interested in ${title}`;
      Linking.openURL(
        `whatsapp://send?phone=${phone}&text=${encodeURIComponent(message)}`
      );
    }
  };

  const handleSendInquiry = () => {
    navigation.navigate('SendInquiry', { propertyId: id });
  };

  const handlePayRent = () => {
    // Navigate to PayRentInput so user can enter amount and due date first.
    const rentIdCandidate = prop.rent_id || prop.rent?.id || null;

    const params = {
      rentId: rentIdCandidate,
      propertyId: id,
      amount: prop.monthly_rent || 0,
      propertyName: prop.title || prop.address || '',
      dueDate: '',
      period: '',
    };

    try {
      // Preferred: navigate via parent to target Main->Home stack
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
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out this property: ${title} - GMD ${(prop.monthly_rent ?? 0).toLocaleString()}/month`,
        url: `https://yourdomain.com/properties/${id}`,
        title,
      });
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  if (error || !property || (!property.data && typeof property !== 'object')) {
    return (
      <View style={styles.center}>
        <MaterialIcons name="error-outline" size={64} color="#999" />
        <Text style={styles.errorText}>{error?.message || 'Property not found'}</Text>
        <TouchableOpacity 
          style={styles.retryButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.retryButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // prop and title already defined above
  const images = Array.isArray(prop.images) ? prop.images : [];
  
  // Check if the current user is the landlord/owner of this property
  const isOwnProperty = user && prop.landlord_id && user.id === prop.landlord_id;

  const renderImageItem = ({ item }) => (
    <Image
      source={{ uri: item }}
      style={styles.mainImage}
      resizeMode="cover"
    />
  );

  return (
    <View style={styles.containerOuter}>
      <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16}>
      {/* Image Carousel */}
      <View style={styles.imageContainer}>
        {images.length > 0 ? (
          <>
            <FlatList
              ref={imageScrollRef}
              data={images}
              renderItem={renderImageItem}
              keyExtractor={(item, index) => index.toString()}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onViewableItemsChanged={onImageViewableItemsChanged}
              viewabilityConfig={viewabilityConfig}
              style={styles.imageScroll}
            />
            {images.length > 1 && (
              <View style={styles.imageIndicators}>
                {images.map((_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.indicator,
                      activeImageIndex === index && styles.activeIndicator,
                    ]}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <View style={styles.noImage}>
            <MaterialIcons name="image-not-supported" size={48} color="#ccc" />
          </View>
        )}

        {/* Header Buttons */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialIcons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>

        <View style={styles.topButtons}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={handleFavorite}
          >
            <MaterialIcons
              name={isFavorite ? 'favorite' : 'favorite-border'}
              size={24}
              color={isFavorite ? '#FF5722' : 'white'}
            />
          </TouchableOpacity>

          <TouchableOpacity style={styles.headerButton} onPress={handleShare}>
            <MaterialIcons name="share" size={24} color="white" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.content}>
        {/* Title and Price */}
        <View style={styles.headerSection}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>{title}</Text>
            <View style={styles.typeBadge}>
              <Text style={styles.typeText}>{prop.property_type || 'Type'}</Text>
            </View>
          </View>
          <Text style={styles.price}>
            GMD {(prop.monthly_rent ?? 0).toLocaleString()}
          </Text>
          <Text style={styles.priceLabel}>/month</Text>
        </View>

        {/* Location */}
        <View style={styles.section}>
          <View style={styles.locationRow}>
            <MaterialIcons name="location-on" size={20} color="#4CAF50" />
            <View style={styles.locationInfo}>
              <Text style={styles.locationZone}>
                {prop.location_zone?.zone_name || prop.zone || 'Location'}
              </Text>
              <Text style={styles.locationAddress}>{prop.address || 'Address not available'}</Text>
            </View>
          </View>
        </View>

        {/* Property Details */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Details</Text>
          <View style={styles.detailsGrid}>
            <View style={styles.detailBox}>
              <MaterialIcons name="bed" size={24} color="#4CAF50" />
              <Text style={styles.detailLabel}>Bedrooms</Text>
              <Text style={styles.detailValue}>{prop.bedrooms}</Text>
            </View>
            <View style={styles.detailBox}>
              <MaterialIcons name="bathtub" size={24} color="#4CAF50" />
              <Text style={styles.detailLabel}>Bathrooms</Text>
              <Text style={styles.detailValue}>{prop.bathrooms}</Text>
            </View>
            <View style={styles.detailBox}>
              <MaterialIcons name="square-foot" size={24} color="#4CAF50" />
              <Text style={styles.detailLabel}>Size</Text>
              <Text style={styles.detailValue}>
                {prop.size_sqft ? `${prop.size_sqft}ft²` : 'N/A'}
              </Text>
            </View>
            <View style={styles.detailBox}>
              <MaterialIcons name="checkroom" size={24} color="#4CAF50" />
              <Text style={styles.detailLabel}>Furnishing</Text>
              <Text style={styles.detailValue}>
                {prop.furnishing.replace('_', ' ')}
              </Text>
            </View>
          </View>
        </View>

        {/* Description */}
        {prop.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About</Text>
            <Text style={styles.description}>{prop.description}</Text>
          </View>
        )}

        {/* Amenities */}
        {Array.isArray(prop.amenities) && prop.amenities.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Amenities</Text>
            <View style={styles.amenitiesList}>
              {prop.amenities.map((amenity, index) => (
                <View key={index} style={styles.amenityItem}>
                  <MaterialIcons name="check-circle" size={18} color="#4CAF50" />
                  <Text style={styles.amenityText}>{amenity}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Rental Plans */}
        {Array.isArray(prop.rental_plans) && prop.rental_plans.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Rental Plans</Text>
            {prop.rental_plans.map((plan) => (
              <TouchableOpacity
                key={plan.id}
                style={[
                  styles.planCard,
                  selectedPlan?.id === plan.id && styles.planCardSelected,
                ]}
                onPress={() => setSelectedPlan(plan)}
              >
                <View style={styles.planHeader}>
                  <Text style={styles.planName}>{plan.plan_name}</Text>
                  <Text style={styles.planDuration}>
                    {plan.duration_months} months
                  </Text>
                </View>
                <Text style={styles.planPrice}>
                  GMD {(plan.total_price ?? 0).toLocaleString()}
                </Text>
                {plan.discount_percentage > 0 && (
                  <Text style={styles.discount}>
                    Save {plan.discount_percentage}%
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Map */}
        {prop.latitude && prop.longitude && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Location on Map</Text>
            {Platform.OS === 'web' ? (
              <View style={[styles.map, styles.mapPlaceholder]}>
                <MaterialIcons name="map" size={48} color="#999" />
                <Text style={styles.mapText}>Map view not available on web</Text>
                <TouchableOpacity
                  style={styles.openMapButton}
                  onPress={async () => {
                    const url = `https://www.google.com/maps?q=${prop.latitude},${prop.longitude}`;
                    try {
                      await WebBrowser.openBrowserAsync(url);
                    } catch (e) {
                      Alert.alert('Error', 'Failed to open maps');
                    }
                  }}
                >
                  <Text style={styles.openMapText}>Open in Google Maps</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <MapView
                style={styles.map}
                initialRegion={{
                  latitude: parseFloat(prop.latitude),
                  longitude: parseFloat(prop.longitude),
                  latitudeDelta: 0.01,
                  longitudeDelta: 0.01,
                }}
              >
                <Marker
                  coordinate={{
                    latitude: parseFloat(prop.latitude),
                    longitude: parseFloat(prop.longitude),
                  }}
                  title={title}
                />
              </MapView>
            )}
          </View>
        )}

        {/* Landlord Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Landlord</Text>
          <View style={styles.landlordCard}>
            <View style={styles.landlordInfo}>
              <Text style={styles.landlordName}>
                {(property.landlord_info || prop.landlord_info)?.name}
              </Text>
              <Text style={styles.landlordEmail}>
                {(property.landlord_info || prop.landlord_info)?.email}
              </Text>
            </View>
          </View>
        </View>

        {/* Ratings & Reviews */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.ratingsButton}
            onPress={() =>
              navigation.navigate('PropertyRatings', {
                propertyId: id,
                propertyTitle: title,
              })
            }
          >
            <View style={styles.ratingsButtonLeft}>
              <MaterialIcons name="star" size={24} color="#FFD700" />
              <View style={styles.ratingsButtonText}>
                <Text style={styles.ratingsTitle}>Ratings & Reviews</Text>
                <Text style={styles.ratingsSubtitle}>See what tenants say</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={24} color="#999" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleContactLandlord}
        >
          <MaterialIcons name="call" size={20} color="#4CAF50" />
          <Text style={styles.secondaryButtonText}>Call</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleWhatsApp}
        >
          <MaterialIcons name="chat" size={20} color="#4CAF50" />
          <Text style={styles.secondaryButtonText}>WhatsApp</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleSendInquiry}
        >
          <Text style={styles.primaryButtonText}>Send Inquiry</Text>
        </TouchableOpacity>
        
        {/* Make Payment moved to floating sticky bottom bar */}
      </View>
      </ScrollView>

      {/* Floating sticky bottom payment bar - Only show if not landlord's own property */}
      {((property?.data ?? property)?.monthly_rent) && !isOwnProperty ? (
        <Animated.View
          style={[
            styles.floatingBar,
            { transform: [{ translateY }] },
          ]}
          pointerEvents="box-none"
        >
          <TouchableOpacity
            style={styles.floatingLeft}
            onPress={handleSendInquiry}
          >
            <MaterialIcons name="chat" size={20} color="#4CAF50" />
            <Text style={styles.floatingLeftText}>Send Inquiry</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.floatingRight}
            onPress={handlePayRent}
          >
            <MaterialIcons name="payment" size={20} color="#fff" />
            <Text style={styles.floatingRightText}>Make Payment</Text>
          </TouchableOpacity>
        </Animated.View>
      ) : null}
      
      {/* Alternative bar for landlords viewing their own property */}
      {((property?.data ?? property)?.monthly_rent) && isOwnProperty ? (
        <View style={styles.ownerPropertyBar}>
          <MaterialIcons name="home" size={24} color="#4CAF50" />
          <Text style={styles.ownerPropertyText}>This is your property</Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageContainer: {
    position: 'relative',
    height: 300,
    backgroundColor: '#f0f0f0',
  },
  imageScroll: {
    width: '100%',
    height: '100%',
  },
  mainImage: {
    width: Dimensions.get('window').width,
    height: 300,
  },
  noImage: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#eee',
  },
  imageIndicators: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  indicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.5)',
    marginHorizontal: 4,
  },
  activeIndicator: {
    backgroundColor: 'white',
    width: 20,
  },
  backButton: {
    position: 'absolute',
    top: 16,
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topButtons: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  content: {
    padding: 16,
  },
  headerSection: {
    marginBottom: 24,
  },
  titleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  typeBadge: {
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  typeText: {
    fontSize: 12,
    color: '#1976D2',
    fontWeight: '500',
  },
  price: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  priceLabel: {
    fontSize: 12,
    color: '#999',
  },
  section: {
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  locationRow: {
    flexDirection: 'row',
  },
  locationInfo: {
    marginLeft: 12,
    flex: 1,
  },
  locationZone: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  locationAddress: {
    fontSize: 12,
    color: '#666',
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  detailBox: {
    width: '48%',
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 11,
    color: '#999',
    marginTop: 4,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginTop: 2,
  },
  description: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  amenitiesList: {
    flexDirection: 'column',
  },
  amenityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  amenityText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 8,
    flex: 1,
  },
  planCard: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  planCardSelected: {
    borderColor: '#4CAF50',
    backgroundColor: '#F1F8F4',
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  planName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  planDuration: {
    fontSize: 12,
    color: '#999',
  },
  planPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  discount: {
    fontSize: 12,
    color: '#FF5722',
    marginTop: 4,
  },
  map: {
    height: 250,
    borderRadius: 8,
  },
  mapPlaceholder: {
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  mapText: {
    fontSize: 14,
    color: '#666',
    marginTop: 10,
    marginBottom: 15,
  },
  openMapButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  openMapText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  landlordCard: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
  },
  landlordInfo: {
    flex: 1,
  },
  landlordName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  landlordEmail: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  actionButtons: {
    flexDirection: 'row',
    padding: 16,
    gap: 8,
  },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 12,
  },
  secondaryButtonText: {
    color: '#4CAF50',
    fontWeight: '600',
    marginLeft: 6,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  containerOuter: {
    flex: 1,
    backgroundColor: '#fff',
    position: 'relative',
  },
  scrollArea: {
    flex: 1,
    paddingBottom: 140,
  },
  floatingBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    zIndex: 20,
    alignItems: 'center',
  },
  floatingButton: {
    width: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  floatingButtonText: {
    color: '#fff',
    fontWeight: '700',
    marginLeft: 10,
    fontSize: 16,
  },
  floatingLeft: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  floatingLeftText: {
    color: '#4CAF50',
    fontWeight: '700',
    marginLeft: 8,
    fontSize: 14,
  },
  floatingRight: {
    flex: 1,
    backgroundColor: '#4CAF50',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  floatingRightText: {
    color: '#fff',
    fontWeight: '700',
    marginLeft: 8,
    fontSize: 14,
  },
  ratingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  ratingsButtonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  ratingsButtonText: {
    marginLeft: 12,
  },
  ratingsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  ratingsSubtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  ownerPropertyBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#E8F5E9',
    borderTopWidth: 2,
    borderTopColor: '#4CAF50',
    paddingVertical: 14,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerPropertyText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    marginTop: 16,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  retryButton: {
    marginTop: 24,
    backgroundColor: '#4CAF50',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default PropertyDetailScreen;
