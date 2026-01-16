import React from 'react';
import {
  View,
  StyleSheet,
  Image,
  TouchableOpacity,
  Text,
  FlatList,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { navigateToPropertyDetail } from '../navigation/NavigationService';
import { useAuthStore } from '../store';

const PropertyCard = ({ property, onPress, isFavorite, onFavoritePress }) => {
  if (!property) return null; // guard against undefined items

  const { user } = useAuthStore();
  const images = Array.isArray(property.images) ? property.images : [];
  const imageUrl = images[0] || 'https://via.placeholder.com/300x200';
  const monthlyRent = property.monthly_rent || 0;
  const bedrooms = property.bedrooms || 0;
  const bathrooms = property.bathrooms || 0;
  const locationName = property.location_zone?.zone_name || property.address || 'Location N/A';
  const propertyType = property.property_type || 'Property';
  
  // Check if the current user is the landlord/owner of this property
  const isOwnProperty = user && property.landlord_id && user.id === property.landlord_id;
  
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigateToPropertyDetail(property)}
      activeOpacity={0.7}
    >
      {/* Image Container */}
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: imageUrl }}
          style={styles.image}
          resizeMode="cover"
        />
        
        {/* Featured Badge */}
        {property.is_featured && (
          <View style={styles.featuredBadge}>
            <Text style={styles.featuredText}>FEATURED</Text>
          </View>
        )}
        
        {/* Favorite Button */}
        <TouchableOpacity
          style={styles.favoriteButton}
          onPress={() => onFavoritePress?.(property.id)}
        >
          <MaterialIcons
            name={isFavorite ? 'favorite' : 'favorite-border'}
            size={24}
            color={isFavorite ? '#FF5722' : 'white'}
          />
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {/* Title and Location */}
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={1}>
            {property.title || 'Untitled Property'}
          </Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {propertyType}
            </Text>
          </View>
        </View>

        {/* Location */}
        <View style={styles.locationRow}>
          <MaterialIcons name="location-on" size={14} color="#666" />
          <Text style={styles.location}>
            {locationName}
          </Text>
        </View>

        {/* Details */}
        <View style={styles.detailsRow}>
          <View style={styles.detailItem}>
            <MaterialIcons name="bed" size={14} color="#999" />
            <Text style={styles.detailText}>{bedrooms} bed</Text>
          </View>
          <View style={styles.detailItem}>
            <MaterialIcons name="bathtub" size={14} color="#999" />
            <Text style={styles.detailText}>{bathrooms} bath</Text>
          </View>
          <View style={styles.detailItem}>
            <MaterialIcons name="square-foot" size={14} color="#999" />
            <Text style={styles.detailText}>
              {property.size_sqft ? `${property.size_sqft}ft²` : 'N/A'}
            </Text>
          </View>
        </View>

        {/* Price and Button */}
        <View style={styles.footer}>
          <View>
            <Text style={styles.price}>
              GMD {monthlyRent.toLocaleString()}
            </Text>
            <Text style={styles.priceLabel}>/month</Text>
          </View>
          <TouchableOpacity
            style={styles.viewButton}
            onPress={() => navigateToPropertyDetail(property)}
          >
            <Text style={styles.viewButtonText}>View</Text>
            <MaterialIcons name="arrow-forward" size={16} color="white" />
          </TouchableOpacity>
        </View>

        {/* Amenities Preview */}
        {Array.isArray(property.amenities) && property.amenities.length > 0 && (
          <View style={styles.amenitiesPreview}>
            {property.amenities.slice(0, 3).map((amenity, index) => (
              <View key={index} style={styles.amenityTag}>
                <Text style={styles.amenityText}>{amenity}</Text>
              </View>
            ))}
            {property.amenities.length > 3 && (
              <Text style={styles.moreAmenities}>
                +{property.amenities.length - 3}
              </Text>
            )}
          </View>
        )}

        {/* ModemPay Button - Only show if not the landlord's own property */}
        {!isOwnProperty && (
          <TouchableOpacity
            style={styles.payButton}
            onPress={() => onPress && onPress('pay', property)}
          >
            <MaterialIcons name="payment" size={20} color="#fff" style={styles.payIcon} />
            <Text style={styles.payButtonText}>Pay Rent (ModemPay)</Text>
          </TouchableOpacity>
        )}
        
        {/* Alternative action for landlords viewing their own property */}
        {isOwnProperty && (
          <View style={styles.ownerBadgeContainer}>
            <MaterialIcons name="home" size={18} color="#4CAF50" />
            <Text style={styles.ownerBadgeText}>Your Property</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  imageContainer: {
    position: 'relative',
    height: 200,
    backgroundColor: '#f0f0f0',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  featuredBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: '#FF5722',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  featuredText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  favoriteButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginRight: 8,
  },
  badge: {
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 11,
    color: '#1976D2',
    fontWeight: '500',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  location: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  detailsRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  detailText: {
    fontSize: 11,
    color: '#999',
    marginLeft: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  price: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  priceLabel: {
    fontSize: 11,
    color: '#999',
  },
  viewButton: {
    flexDirection: 'row',
    backgroundColor: '#4CAF50',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  viewButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
    marginRight: 4,
  },
  amenitiesPreview: {
    flexDirection: 'row',
    marginTop: 8,
    flexWrap: 'wrap',
  },
  amenityTag: {
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginRight: 6,
    marginBottom: 4,
  },
  amenityText: {
    fontSize: 10,
    color: '#666',
  },
  moreAmenities: {
    fontSize: 10,
    color: '#999',
    fontWeight: '500',
  },
  payButton: {
    backgroundColor: '#4CAF50',
    padding: 10,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    justifyContent: 'center',
  },
  payIcon: {
    marginRight: 6,
  },
  payButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  ownerBadgeContainer: {
    backgroundColor: '#E8F5E9',
    padding: 10,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  ownerBadgeText: {
    color: '#4CAF50',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
});

export default PropertyCard;
