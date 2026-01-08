import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import * as ImagePicker from 'expo-image-picker';
import { useRoute } from '@react-navigation/native';
import { propertyPostingService } from '../services';
import { useAuthStore } from '../store';
import { parseApiError } from '../utils/errorHandler';

const PROPERTY_TYPES = ['apartment', 'house', 'studio', 'villa', 'compound'];
const FURNISHING = ['furnished', 'semi_furnished', 'unfurnished'];

const AddPropertyScreen = ({ navigation }) => {
  const route = useRoute();
  const { user } = useAuthStore();
  const editingProperty = route.params?.property;
  const isEdit = Boolean(editingProperty?.id);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [propertyType, setPropertyType] = useState('apartment');
  const [furnishing, setFurnishing] = useState('unfurnished');
  const [bedrooms, setBedrooms] = useState('1');
  const [bathrooms, setBathrooms] = useState('1');
  const [monthlyRent, setMonthlyRent] = useState('');
  const [locationZoneId, setLocationZoneId] = useState('');
  const [address, setAddress] = useState('');
  const [amenitiesText, setAmenitiesText] = useState('');
  const [existingImages, setExistingImages] = useState([]);
  const [pickedImages, setPickedImages] = useState([]);
  const [replaceImages, setReplaceImages] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingProperty) {
      setTitle(editingProperty.title || '');
      setDescription(editingProperty.description || '');
      setPropertyType(editingProperty.property_type || 'apartment');
      setFurnishing(editingProperty.furnishing || 'unfurnished');
      setBedrooms(String(editingProperty.bedrooms ?? '1'));
      setBathrooms(String(editingProperty.bathrooms ?? '1'));
      setMonthlyRent(String(editingProperty.monthly_rent ?? ''));
      setLocationZoneId(String(editingProperty.location_zone_id ?? ''));
      setAddress(editingProperty.address || '');
      if (Array.isArray(editingProperty.amenities)) {
        setAmenitiesText(editingProperty.amenities.join(', '));
      }
      setExistingImages(Array.isArray(editingProperty.images) ? editingProperty.images : []);
    }
  }, [editingProperty]);

  const requestMediaPermission = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    return status === 'granted';
  };

  const pickImages = async () => {
    const granted = await requestMediaPermission();
    if (!granted) {
      Alert.alert('Permission needed', 'Allow photo library access to attach images.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.8,
    });

    if (result.canceled) return;

    const assets = result.assets || [];
    const mapped = assets.map((asset, index) => ({
      uri: asset.uri,
      name: asset.fileName || `photo_${Date.now()}_${index}.jpg`,
      type: asset.mimeType || 'image/jpeg',
    }));
    setPickedImages((prev) => [...prev, ...mapped]);
  };

  const removePicked = (uri) => {
    setPickedImages((prev) => prev.filter((img) => img.uri !== uri));
  };

  const removeExisting = (url) => {
    setExistingImages((prev) => prev.filter((img) => img !== url));
  };

  const handleSubmit = async () => {
    if (!user?.role || user.role !== 'landlord') {
      Alert.alert('Landlord required', 'Only landlord accounts can add properties.');
      return;
    }

    if (!title || !description || !monthlyRent || !locationZoneId) {
      Alert.alert('Missing fields', 'Title, description, rent, and location zone are required.');
      return;
    }

    const payload = {
      title,
      description,
      property_type: propertyType,
      furnishing,
      bedrooms: Number(bedrooms) || 0,
      bathrooms: Number(bathrooms) || 0,
      address,
      monthly_rent: Number(monthlyRent),
      location_zone_id: Number(locationZoneId),
      amenities: amenitiesText
        ? amenitiesText.split(',').map((a) => a.trim()).filter(Boolean)
        : [],
      images: replaceImages ? [] : existingImages,
      replace_images: isEdit ? replaceImages : undefined,
    };

    try {
      setSaving(true);
      if (isEdit) {
        await propertyPostingService.updateProperty(editingProperty.id, payload, pickedImages);
      } else {
        await propertyPostingService.createProperty(payload, pickedImages);
      }
      Alert.alert('Success', isEdit ? 'Property updated successfully' : 'Property created successfully', [
        {
          text: 'OK',
          onPress: () => {
            navigation.goBack();
          },
        },
      ]);
    } catch (err) {
      const errorMsg = parseApiError(err);
      
      // Check if error is due to subscription requirement
      if (err.response?.status === 402 || err.response?.data?.requires_subscription) {
        Alert.alert(
          'Subscription Required',
          'You need to subscribe to a plan before you can post properties.',
          [
            {
              text: 'Cancel',
              style: 'cancel',
            },
            {
              text: 'View Plans',
              onPress: () => navigation.navigate('PlanSelection'),
            },
          ]
        );
      } else {
        Alert.alert('Error', errorMsg);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{isEdit ? 'Edit Property' : 'Add Property'}</Text>
      <Text style={styles.subtitle}>
        Landlords can {isEdit ? 'update' : 'create'} listings here.
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Title *</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Cozy 2BR apartment"
        />

        <Text style={styles.label}>Description *</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={description}
          onChangeText={setDescription}
          placeholder="Describe the property"
          multiline
        />

        <Text style={styles.label}>Property Type</Text>
        <View style={styles.pickerWrapper}>
          <Picker
            selectedValue={propertyType}
            onValueChange={setPropertyType}
          >
            {PROPERTY_TYPES.map((p) => (
              <Picker.Item label={p} value={p} key={p} />
            ))}
          </Picker>
        </View>

        <Text style={styles.label}>Furnishing</Text>
        <View style={styles.pickerWrapper}>
          <Picker
            selectedValue={furnishing}
            onValueChange={setFurnishing}
          >
            {FURNISHING.map((f) => (
              <Picker.Item label={f} value={f} key={f} />
            ))}
          </Picker>
        </View>

        <View style={styles.row}>
          <View style={styles.rowItem}>
            <Text style={styles.label}>Bedrooms</Text>
            <TextInput
              style={styles.input}
              value={bedrooms}
              onChangeText={setBedrooms}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.rowItem}>
            <Text style={styles.label}>Bathrooms</Text>
            <TextInput
              style={styles.input}
              value={bathrooms}
              onChangeText={setBathrooms}
              keyboardType="number-pad"
            />
          </View>
        </View>

        <Text style={styles.label}>Monthly Rent (GMD) *</Text>
        <TextInput
          style={styles.input}
          value={monthlyRent}
          onChangeText={setMonthlyRent}
          keyboardType="numeric"
          placeholder="5000"
        />

        <Text style={styles.label}>Location Zone ID *</Text>
        <TextInput
          style={styles.input}
          value={locationZoneId}
          onChangeText={setLocationZoneId}
          keyboardType="number-pad"
          placeholder="e.g. 1"
        />

        <Text style={styles.label}>Address</Text>
        <TextInput
          style={styles.input}
          value={address}
          onChangeText={setAddress}
          placeholder="Street, area"
        />

        <Text style={styles.label}>Amenities (comma-separated)</Text>
        <TextInput
          style={styles.input}
          value={amenitiesText}
          onChangeText={setAmenitiesText}
          placeholder="parking, wifi, garden"
        />

        <View style={styles.imagesHeader}>
          <Text style={styles.label}>Images</Text>
          {isEdit && (
            <TouchableOpacity onPress={() => setReplaceImages((prev) => !prev)}>
              <Text style={styles.toggleText}>
                Replace images: {replaceImages ? 'Yes' : 'No'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {existingImages.length > 0 && !replaceImages && (
          <View style={styles.imageList}>
            {existingImages.map((url) => (
              <View key={url} style={styles.imageRow}>
                <Image source={{ uri: url }} style={styles.thumb} />
                <TouchableOpacity onPress={() => removeExisting(url)}>
                  <Text style={styles.removeText}>Remove</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {pickedImages.length > 0 && (
          <View style={styles.imageList}>
            {pickedImages.map((img) => (
              <View key={img.uri} style={styles.imageRow}>
                <Image source={{ uri: img.uri }} style={styles.thumb} />
                <TouchableOpacity onPress={() => removePicked(img.uri)}>
                  <Text style={styles.removeText}>Remove</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <TouchableOpacity style={styles.secondaryButton} onPress={pickImages}>
          <Text style={styles.secondaryButtonText}>Add Photos</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, saving && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>{isEdit ? 'Update Property' : 'Create Property'}</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: '#f8f9fa',
    flexGrow: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: '#eee',
  },
  label: {
    fontSize: 12,
    color: '#666',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  multiline: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#f9f9f9',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  rowItem: {
    flex: 1,
  },
  imagesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  toggleText: {
    color: '#4CAF50',
    fontSize: 12,
    fontWeight: '600',
  },
  imageList: {
    marginTop: 8,
    gap: 8,
  },
  imageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: '#eee',
  },
  removeText: {
    color: '#d32f2f',
    fontSize: 12,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: '#E8F5E9',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  secondaryButtonText: {
    color: '#2E7D32',
    fontWeight: '700',
    fontSize: 14,
  },
  button: {
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
});

export default AddPropertyScreen;