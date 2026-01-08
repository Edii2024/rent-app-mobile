import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { MaterialIcons } from '@expo/vector-icons';
import { usePropertyStore } from '../store';

const SearchAndFilterScreen = ({ navigation }) => {
  const filters = usePropertyStore((state) => state.filters);
  const updateFilter = usePropertyStore((state) => state.updateFilter);
  const setFilters = usePropertyStore((state) => state.setFilters);
  const clearFilters = usePropertyStore((state) => state.clearFilters);

  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const handleSearch = () => {
    navigation.navigate('PropertyList', { filters });
  };

  const handleAmenityToggle = (amenity) => {
    const currentAmenities = filters.amenities;
    const updatedAmenities = currentAmenities.includes(amenity)
      ? currentAmenities.filter((a) => a !== amenity)
      : [...currentAmenities, amenity];
    updateFilter('amenities', updatedAmenities);
  };

  const amenityOptions = [
    'parking',
    'garden',
    'pool',
    'gym',
    'security',
    'generator',
    'borehole',
    'solar',
    'air_conditioning',
    'wifi',
  ];

  return (
    <ScrollView style={styles.container}>
      {/* Search Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Find Your Perfect Home</Text>
        <Text style={styles.headerSubtitle}>
          Search and filter properties in Gambia
        </Text>
      </View>

      {/* Quick Filters */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Location</Text>

        <View style={styles.filterGroup}>
          <Text style={styles.label}>Region</Text>
          <Picker
            selectedValue={filters.region}
            onValueChange={(value) => updateFilter('region', value)}
            style={styles.picker}
          >
            <Picker.Item label="All Regions" value="" />
            <Picker.Item label="Banjul" value="Banjul" />
            <Picker.Item label="Kanifing" value="Kanifing" />
            <Picker.Item label="Brikama" value="Brikama" />
            <Picker.Item label="Mansakonko" value="Mansakonko" />
            <Picker.Item label="Kerewan" value="Kerewan" />
          </Picker>
        </View>

        <View style={styles.filterGroup}>
          <Text style={styles.label}>Area Type</Text>
          <View style={styles.chipGroup}>
            {['urban', 'suburban', 'rural', 'outskirts'].map((type) => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.chip,
                  filters.zoneType === type && styles.chipActive,
                ]}
                onPress={() => updateFilter('zoneType', type)}
              >
                <Text
                  style={[
                    styles.chipText,
                    filters.zoneType === type && styles.chipTextActive,
                  ]}
                >
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* Price Range */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Price Range (GMD)</Text>
        <View style={styles.priceInputs}>
          <TextInput
            style={styles.priceInput}
            placeholder="Min"
            keyboardType="numeric"
            value={filters.minPrice}
            onChangeText={(value) => updateFilter('minPrice', value)}
          />
          <Text style={styles.priceSeparator}>-</Text>
          <TextInput
            style={styles.priceInput}
            placeholder="Max"
            keyboardType="numeric"
            value={filters.maxPrice}
            onChangeText={(value) => updateFilter('maxPrice', value)}
          />
        </View>
      </View>

      {/* Property Details */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Property Details</Text>

        <View style={styles.filterGroup}>
          <Text style={styles.label}>Bedrooms</Text>
          <Picker
            selectedValue={filters.bedrooms}
            onValueChange={(value) => updateFilter('bedrooms', value)}
            style={styles.picker}
          >
            <Picker.Item label="Any" value="" />
            <Picker.Item label="Studio" value="0" />
            <Picker.Item label="1" value="1" />
            <Picker.Item label="2" value="2" />
            <Picker.Item label="3" value="3" />
            <Picker.Item label="4+" value="4" />
          </Picker>
        </View>

        <View style={styles.filterGroup}>
          <Text style={styles.label}>Property Type</Text>
          <Picker
            selectedValue={filters.propertyType}
            onValueChange={(value) => updateFilter('propertyType', value)}
            style={styles.picker}
          >
            <Picker.Item label="Any Type" value="" />
            <Picker.Item label="Apartment" value="apartment" />
            <Picker.Item label="House" value="house" />
            <Picker.Item label="Villa" value="villa" />
            <Picker.Item label="Studio" value="studio" />
            <Picker.Item label="Commercial" value="commercial" />
          </Picker>
        </View>

        <View style={styles.filterGroup}>
          <Text style={styles.label}>Furnishing</Text>
          <Picker
            selectedValue={filters.furnishing}
            onValueChange={(value) => updateFilter('furnishing', value)}
            style={styles.picker}
          >
            <Picker.Item label="Any" value="" />
            <Picker.Item label="Furnished" value="furnished" />
            <Picker.Item label="Semi-Furnished" value="semi_furnished" />
            <Picker.Item label="Unfurnished" value="unfurnished" />
          </Picker>
        </View>
      </View>

      {/* Amenities */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Amenities</Text>
        <View style={styles.amenitiesGrid}>
          {amenityOptions.map((amenity) => (
            <TouchableOpacity
              key={amenity}
              style={[
                styles.amenityChip,
                filters.amenities.includes(amenity) &&
                  styles.amenityChipSelected,
              ]}
              onPress={() => handleAmenityToggle(amenity)}
            >
              <Text
                style={[
                  styles.amenityText,
                  filters.amenities.includes(amenity) &&
                    styles.amenityTextSelected,
                ]}
              >
                {amenity.replace('_', ' ')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Sorting */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Sort By</Text>
        <Picker
          selectedValue={filters.sortBy}
          onValueChange={(value) => updateFilter('sortBy', value)}
          style={styles.picker}
        >
          <Picker.Item label="Newest" value="newest" />
          <Picker.Item label="Price: Low to High" value="price_asc" />
          <Picker.Item label="Price: High to Low" value="price_desc" />
          <Picker.Item label="Most Popular" value="popular" />
        </Picker>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={styles.clearButton}
          onPress={clearFilters}
        >
          <MaterialIcons name="refresh" size={20} color="#4CAF50" />
          <Text style={styles.clearButtonText}>Reset</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.searchButton} onPress={handleSearch}>
          <MaterialIcons name="search" size={20} color="white" />
          <Text style={styles.searchButtonText}>Search</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: 'white',
    padding: 16,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },
  section: {
    backgroundColor: 'white',
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  filterGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    color: '#666',
    marginBottom: 6,
  },
  picker: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  chipActive: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  chipText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  chipTextActive: {
    color: 'white',
  },
  priceInputs: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priceInput: {
    flex: 1,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  priceSeparator: {
    marginHorizontal: 8,
    color: '#666',
  },
  amenitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  amenityChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    margin: 4,
    borderWidth: 1,
    borderColor: '#eee',
  },
  amenityChipSelected: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  amenityText: {
    fontSize: 12,
    color: '#666',
  },
  amenityTextSelected: {
    color: 'white',
    fontWeight: '500',
  },
  actionButtons: {
    flexDirection: 'row',
    padding: 16,
    gap: 8,
    marginBottom: 20,
  },
  clearButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 12,
  },
  clearButtonText: {
    color: '#4CAF50',
    fontWeight: '600',
    marginLeft: 6,
  },
  searchButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 12,
  },
  searchButtonText: {
    color: 'white',
    fontWeight: '600',
    marginLeft: 6,
  },
});

export default SearchAndFilterScreen;
