import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

const PayRentInputScreen = ({ route, navigation }) => {
  const params = route.params || {};
  const { rentId = null, propertyId = null, propertyName = '' } = params;

  const [amount, setAmount] = useState(params.amount ? String(params.amount) : '');
  const [dueDate, setDueDate] = useState(params.dueDate || '');

  const handleProceed = () => {
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      Alert.alert('Invalid amount', 'Please enter a valid payment amount');
      return;
    }
    if (!dueDate) {
      Alert.alert('Missing due date', 'Please enter the due date for this payment');
      return;
    }

    // Navigate to existing PaymentScreen with captured values
    navigation.navigate('PaymentScreen', {
      rentId,
      propertyId,
      amount: Number(amount),
      propertyName,
      dueDate,
      period: params.period || '',
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Pay Rent</Text>
      {propertyName ? <Text style={styles.subtitle}>{propertyName}</Text> : null}

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Amount (GMD)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
          placeholder="Enter amount"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Due Date</Text>
        <TextInput
          style={styles.input}
          value={dueDate}
          onChangeText={setDueDate}
          placeholder="YYYY-MM-DD"
        />
      </View>

      <TouchableOpacity style={styles.button} onPress={handleProceed}>
        <MaterialIcons name="payment" size={20} color="#fff" />
        <Text style={styles.buttonText}>Proceed to Payment</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 8 },
  subtitle: { color: '#666', marginBottom: 16 },
  inputGroup: { marginBottom: 12 },
  label: { fontSize: 12, color: '#444', marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10 },
  button: {
    marginTop: 20,
    backgroundColor: '#4CAF50',
    padding: 14,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: { color: '#fff', fontWeight: '700', marginLeft: 8 },
});

export default PayRentInputScreen;
