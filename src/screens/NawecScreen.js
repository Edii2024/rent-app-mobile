import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, FlatList } from 'react-native';
import NawecUnitPreview from '../components/NawecUnitPreview';
import { getNawecTokenHistory } from '../services/nawecService';
import { useAuthStore } from '../store';

const NawecScreen = ({ route }) => {
  const isCommercial = route?.params?.isCommercial || false;
  const { user } = useAuthStore();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      setLoading(true);
      try {
        const data = await getNawecTokenHistory(user.id);
        setHistory(data);
      } catch (e) {
        setHistory([]);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [user.id]);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>NAWEC Electricity Calculator</Text>
      <Text style={styles.subtitle}>
        Instantly preview how many kWh you get for your Dalasi amount. Works for both tenants and landlords.
      </Text>
      <NawecUnitPreview isCommercial={isCommercial} />
      <Text style={styles.historyTitle}>Token History</Text>
      {loading ? (
        <Text>Loading...</Text>
      ) : history.length === 0 ? (
        <Text>No token history found.</Text>
      ) : (
        <FlatList
          data={history}
          keyExtractor={item => item.id.toString()}
          renderItem={({ item }) => (
            <View style={styles.tokenItem}>
              <Text style={styles.tokenCode}>Token: {item.token_code}</Text>
              <Text>Amount: GMD {item.amount_dalasi}</Text>
              <Text>Units: {item.calculated_units} kWh</Text>
              <Text>Date: {new Date(item.purchase_date).toLocaleString()}</Text>
            </View>
          )}
        />
      )}
      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>How it works:</Text>
        <Text style={styles.infoText}>- Enter the amount you want to spend on NAWEC credit.</Text>
        <Text style={styles.infoText}>- The system uses the latest 2026 tariff rates.</Text>
        <Text style={styles.infoText}>- Tenants use the Domestic rate, Landlords can use Commercial rate.</Text>
        <Text style={styles.infoText}>- You can track your tokens and get low credit alerts!</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 16 },
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 8, color: '#1976D2' },
  subtitle: { fontSize: 15, color: '#333', marginBottom: 16 },
  historyTitle: { fontSize: 16, fontWeight: 'bold', marginTop: 24, marginBottom: 8 },
  tokenItem: { backgroundColor: '#F5F5F5', borderRadius: 8, padding: 12, marginBottom: 10 },
  tokenCode: { fontWeight: 'bold', color: '#333' },
  infoBox: { backgroundColor: '#E3F2FD', borderRadius: 8, padding: 16, marginTop: 24 },
  infoTitle: { fontWeight: 'bold', marginBottom: 6, color: '#1565C0' },
  infoText: { fontSize: 13, color: '#333', marginBottom: 2 },
});

export default NawecScreen;
