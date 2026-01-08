import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';

const HelpSupportScreen = () => {
  const openMail = () => {
    Linking.openURL('mailto:support@example.com?subject=Help%20Request');
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Help & Support</Text>
      <Text style={styles.subtitle}>We are here to assist you.</Text>

      <View style={styles.card}>
        <Text style={styles.heading}>FAQs</Text>
        <Text style={styles.placeholder}>Frequently asked questions will appear here.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Contact Support</Text>
        <Text style={styles.placeholder}>Email us if you need more help.</Text>
        <TouchableOpacity style={styles.button} onPress={openMail}>
          <Text style={styles.buttonText}>Email Support</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 16,
    backgroundColor: '#f8f9fa',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#333',
    marginBottom: 6,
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
    marginBottom: 12,
  },
  heading: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 6,
  },
  placeholder: {
    color: '#777',
    fontSize: 14,
    marginBottom: 10,
  },
  button: {
    backgroundColor: '#4CAF50',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default HelpSupportScreen;
