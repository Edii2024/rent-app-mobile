import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, ActivityIndicator, Button } from 'react-native';
import api from '../services/api';

const PropertiesScreen = ({ onLogout }) => {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadProperties();
  }, []);

  const loadProperties = async () => {
    try {
      setLoading(true);
      console.log('📋 Loading properties...');

      const response = await api.get('/properties');
      setProperties(response.data);

    } catch (error) {
      console.error('❌ Properties error:', error.response?.status);

      if (error.response?.status === 401) {
        setError('Please login again');
        if (typeof onLogout === 'function') onLogout();
      } else if (error.response?.status === 401 || error.response?.data?.requires_auth) {
        setError('Subscription required');
      } else {
        setError('Failed to load properties');
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
        <Text>Loading properties...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: 'red', marginBottom: 20 }}>{error}</Text>
        <Button title="Retry" onPress={loadProperties} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={properties}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={{ padding: 15, borderBottomWidth: 1 }}>
            <Text style={{ fontWeight: 'bold' }}>{item.title}</Text>
            <Text>{item.description}</Text>
          </View>
        )}
      />
    </View>
  );
};

export default PropertiesScreen;
