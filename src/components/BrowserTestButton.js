import React from 'react';
import { TouchableOpacity, Text, Alert, Platform, Linking, StyleSheet } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

const TEST_URLS = [
  'https://www.google.com',
  'https://test.checkout.modempay.com',
  'http://www.example.com',
];

export default function BrowserTestButton() {
  const testBrowser = async () => {
    for (const url of TEST_URLS) {
      try {
        // First try WebBrowser (Expo-friendly)
        try {
          await WebBrowser.openBrowserAsync(url);
          Alert.alert('Test Result', `Opened ${url} with WebBrowser`);
          return;
        } catch (_) {
          // fallback to Linking
        }

        const canOpen = await Linking.canOpenURL(url);
        Alert.alert('Test Result', `Can open ${url}: ${canOpen}`);
        if (canOpen) {
          await Linking.openURL(url);
          return;
        }
      } catch (error) {
        // show error and continue to next URL
        Alert.alert('Error', `Failed to open ${url}: ${error?.message || String(error)}`);
      }
    }

    Alert.alert('Browser Test', 'All tests failed. Please ensure a browser is installed and the device allows opening external links.');
  };

  return (
    <TouchableOpacity style={styles.button} onPress={testBrowser}>
      <Text style={styles.text}>Test Browser</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#1976D2',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignSelf: 'flex-end',
    margin: 12,
  },
  text: {
    color: 'white',
    fontWeight: '700',
  },
});
