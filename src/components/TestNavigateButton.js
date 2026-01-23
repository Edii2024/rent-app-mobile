import React from 'react';
import { TouchableOpacity, Text, Alert, StyleSheet } from 'react-native';
import { navigateToPropertyDetail } from '../navigation/NavigationService';

export default function TestNavigateButton({ navigation, propertyId }) {
  const tryNavigate = async () => {
    if (!propertyId) {
      Alert.alert('Test Navigate', 'No propertyId provided (list may be empty).');
      return;
    }

    // Try parent navigate first
    try {
      navigation.getParent?.()?.navigate?.('PropertyDetail', { id: propertyId });
      Alert.alert('Test Navigate', `Parent navigate to PropertyDetail id=${propertyId} dispatched`);
      return;
    } catch (e) {}

    // Try direct navigate from current nav
    try {
      navigation.navigate('PropertyDetail', { id: propertyId });
      Alert.alert('Test Navigate', `Direct navigate to PropertyDetail id=${propertyId} dispatched`);
      return;
    } catch (e) {}

    // Fallback to navigation service helper
    try {
      navigateToPropertyDetail(propertyId);
      Alert.alert('Test Navigate', `NavigationService navigateToPropertyDetail called for id=${propertyId}`);
      return;
    } catch (e) {}

    Alert.alert('Test Navigate', 'All navigation attempts failed');
  };

  return (
    <TouchableOpacity style={styles.button} onPress={tryNavigate}>
      <Text style={styles.text}>Test Navigate</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#FF9800',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignSelf: 'flex-start',
    margin: 12,
  },
  text: { color: 'white', fontWeight: '700' },
});
