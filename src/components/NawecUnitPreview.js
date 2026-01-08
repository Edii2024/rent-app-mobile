import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity } from 'react-native';

const NAWEC_RESIDENTIAL_RATE = 13.85;
const NAWEC_COMMERCIAL_RATE = 14.90;

const NawecUnitPreview = ({ isCommercial = false }) => {
  const [dalasi, setDalasi] = useState('');
  const [units, setUnits] = useState('');

  const handlePreview = (value) => {
    setDalasi(value);
    const num = parseFloat(value);
    if (!isNaN(num) && num > 0) {
      const rate = isCommercial ? NAWEC_COMMERCIAL_RATE : NAWEC_RESIDENTIAL_RATE;
      setUnits((num / rate).toFixed(2));
    } else {
      setUnits('');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Enter Amount (GMD):</Text>
      <TextInput
        style={styles.input}
        keyboardType="numeric"
        value={dalasi}
        onChangeText={handlePreview}
        placeholder="e.g. 500"
      />
      <Text style={styles.result}>
        {units ? `You will get ~${units} kWh` : 'Enter an amount to preview units'}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    margin: 16,
    padding: 16,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    elevation: 2,
  },
  label: {
    fontWeight: 'bold',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 4,
    padding: 8,
    marginBottom: 12,
  },
  result: {
    fontSize: 16,
    color: '#333',
  },
});

export default NawecUnitPreview;
