import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { rentService } from '../services';
import NotificationBadge from '../components/NotificationBadge';

const MyRentsScreen = ({ navigation }) => {
  const [rents, setRents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all'); // all, pending, paid, overdue

  useEffect(() => {
    fetchRents();
  }, [filter]);

  const fetchRents = async () => {
    try {
      setLoading(true);
      const params = {};
      
      if (filter !== 'all') {
        params.status = filter;
      }

      const response = await rentService.getTenantRents(params);
      setRents(response.data || []);
    } catch (error) {
      console.error('Error fetching rents:', error);
      Alert.alert('Error', 'Failed to load rent records');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchRents();
  };

  const handlePayRent = (rent) => {
    if (rent.status === 'paid') {
      Alert.alert('Already Paid', 'This rent has already been paid.');
      return;
    }

    navigation.navigate('Payment', {
      rentId: rent.id,
      amount: rent.total_amount_due || rent.amount,
      propertyName: rent.property?.title || 'Property',
      dueDate: rent.due_date,
      period: `${rent.period_start} - ${rent.period_end}`,
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'paid':
        return '#4CAF50';
      case 'overdue':
        return '#F44336';
      case 'pending':
        return '#FF9800';
      default:
        return '#999';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'paid':
        return 'check-circle';
      case 'overdue':
        return 'warning';
      case 'pending':
        return 'schedule';
      default:
        return 'info';
    }
  };

  const renderRentCard = (rent) => (
    <View key={rent.id} style={styles.rentCard}>
      <View style={styles.rentHeader}>
        <View style={styles.rentTitleContainer}>
          <MaterialIcons name="home" size={20} color="#333" />
          <Text style={styles.rentTitle} numberOfLines={1}>
            {rent.property?.title || 'Property'}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(rent.status) }]}>
          <MaterialIcons name={getStatusIcon(rent.status)} size={16} color="white" />
          <Text style={styles.statusText}>{rent.status}</Text>
        </View>
      </View>

      <View style={styles.rentDetails}>
        <View style={styles.detailRow}>
          <MaterialIcons name="date-range" size={16} color="#666" />
          <Text style={styles.detailLabel}>Period:</Text>
          <Text style={styles.detailValue}>
            {rent.period_start} - {rent.period_end}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <MaterialIcons name="event" size={16} color="#666" />
          <Text style={styles.detailLabel}>Due Date:</Text>
          <Text style={styles.detailValue}>{rent.due_date}</Text>
        </View>

        <View style={styles.detailRow}>
          <MaterialIcons name="attach-money" size={16} color="#666" />
          <Text style={styles.detailLabel}>Amount:</Text>
          <Text style={styles.amountValue}>
            GMD {rent.amount?.toLocaleString()}
          </Text>
        </View>

        {rent.late_fee > 0 && (
          <View style={styles.detailRow}>
            <MaterialIcons name="warning" size={16} color="#F44336" />
            <Text style={[styles.detailLabel, { color: '#F44336' }]}>Late Fee:</Text>
            <Text style={[styles.amountValue, { color: '#F44336' }]}>
              GMD {rent.late_fee?.toLocaleString()}
            </Text>
          </View>
        )}

        {rent.total_amount_due && rent.total_amount_due > rent.amount && (
          <View style={[styles.detailRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total Due:</Text>
            <Text style={styles.totalValue}>
              GMD {rent.total_amount_due?.toLocaleString()}
            </Text>
          </View>
        )}
      </View>

      {rent.status !== 'paid' && (
        <TouchableOpacity
          style={styles.payButton}
          onPress={() => handlePayRent(rent)}
        >
          <MaterialIcons name="payment" size={20} color="white" />
          <Text style={styles.payButtonText}>Pay Now</Text>
        </TouchableOpacity>
      )}

      {rent.status === 'paid' && rent.paid_at && (
        <View style={styles.paidInfo}>
          <MaterialIcons name="check-circle" size={16} color="#4CAF50" />
          <Text style={styles.paidText}>
            Paid on {new Date(rent.paid_at).toLocaleDateString()}
          </Text>
        </View>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading your rents...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Rents</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity 
            onPress={() => navigation.navigate('Notifications')}
            style={styles.iconButton}
          >
            <MaterialIcons name="notifications" size={24} color="#4CAF50" />
            <NotificationBadge />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('PaymentHistory')}>
            <MaterialIcons name="history" size={24} color="#4CAF50" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {['all', 'pending', 'overdue', 'paid'].map((filterOption) => (
            <TouchableOpacity
              key={filterOption}
              style={[
                styles.filterTab,
                filter === filterOption && styles.filterTabActive,
              ]}
              onPress={() => setFilter(filterOption)}
            >
              <Text
                style={[
                  styles.filterTabText,
                  filter === filterOption && styles.filterTabTextActive,
                ]}
              >
                {filterOption.charAt(0).toUpperCase() + filterOption.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Rents List */}
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {rents.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialIcons name="receipt-long" size={80} color="#ccc" />
            <Text style={styles.emptyText}>No rent records found</Text>
            <Text style={styles.emptySubtext}>
              {filter === 'all'
                ? 'You have no rent records yet'
                : `No ${filter} rents at the moment`}
            </Text>
          </View>
        ) : (
          <View style={styles.rentsList}>
            {rents.map(renderRentCard)}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  iconButton: {
    position: 'relative',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  filterContainer: {
    backgroundColor: 'white',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  filterTab: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    marginHorizontal: 5,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
  },
  filterTabActive: {
    backgroundColor: '#4CAF50',
  },
  filterTabText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  filterTabTextActive: {
    color: 'white',
  },
  content: {
    flex: 1,
  },
  rentsList: {
    padding: 15,
  },
  rentCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  rentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  rentTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  rentTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginLeft: 8,
    flex: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 4,
    textTransform: 'capitalize',
  },
  rentDetails: {
    marginBottom: 15,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailLabel: {
    fontSize: 14,
    color: '#666',
    marginLeft: 8,
    marginRight: 5,
  },
  detailValue: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  amountValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  totalRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 10,
  },
  payButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  paidInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginTop: 10,
  },
  paidText: {
    color: '#4CAF50',
    fontSize: 14,
    marginLeft: 6,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 20,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
});

export default MyRentsScreen;
