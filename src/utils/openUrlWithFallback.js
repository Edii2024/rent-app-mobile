import { Linking, Platform, Alert } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

/**
 * Try to open a URL using a sequence of fallbacks:
 * 1. expo-web-browser (preferred in Expo)
 * 2. Linking.canOpenURL + Linking.openURL
 * 3. Android intent URL (targeting Chrome)
 * 4. Show manual alert with URL
 *
 * Returns true if any method succeeded, false otherwise.
 */
export default async function openUrlWithFallback(url) {
  if (!url) return false;

  // Try expo-web-browser first (works well in Expo managed apps)
  try {
    const res = await WebBrowser.openBrowserAsync(url);
    // WebBrowser typically resolves after the browser is opened
    return true;
  } catch (e) {
    console.warn('WebBrowser.openBrowserAsync failed', e);
  }

  // Try Linking
  try {
    const can = await Linking.canOpenURL(url);
    if (can) {
      await Linking.openURL(url);
      return true;
    }
  } catch (e) {
    console.warn('Linking.openURL failed', e);
  }

  // Android-specific intent fallback (attempt to open in Chrome)
  if (Platform.OS === 'android') {
    try {
      const stripped = url.replace(/^https?:\/\//, '');
      const intentUrl = `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;end`;
      const canIntent = await Linking.canOpenURL(intentUrl);
      if (canIntent) {
        await Linking.openURL(intentUrl);
        return true;
      }
    } catch (e) {
      console.warn('Intent fallback failed', e);
    }
  }

  // All attempts failed — show manual option
  Alert.alert(
    'Open in browser',
    `Unable to open the link automatically. Please copy and open in your browser:\n\n${url}`,
    [{ text: 'OK' }]
  );

  return false;
}
