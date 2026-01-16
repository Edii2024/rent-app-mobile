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
import { paymentService } from '../services';

const PaymentHistoryScreen = ({ navigation }) => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filter, setFilter] = useState('all'); // all, success, failed, pending
  const [roleFilter, setRoleFilter] = useState('all'); // all, tenant, landlord
  const [pagination, setPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });

  useEffect(() => {
    fetchPaymentHistory(true); // Reset to page 1 when filter changes
  }, [filter, roleFilter]);

  const fetchPaymentHistory = async (reset = false) => {
    try {
      if (reset) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const page = reset ? 1 : pagination.current_page + 1;
      const params = {
        page,
        per_page: 10,
      };
      
      if (filter !== 'all') {
        params.status = filter;
      }

      if (roleFilter !== 'all') {
        params.role = roleFilter;
      }

      console.log('📄 Fetching payment history:', { page, filter, roleFilter, reset });
      const response = await paymentService.getPaymentHistory(params);
      console.log('📄 Payment history response:', { 
        dataLength: response?.data?.length, 
        pagination: response?.pagination 
      });
      
      if (reset) {
        setPayments(response.data || []);
      } else {
        setPayments(prev => [...prev, ...(response.data || [])]);
      }
      
      if (response.pagination) {
        console.log('📄 Updating pagination:', response.pagination);
        setPagination(response.pagination);
      } else {
        console.warn('⚠️ No pagination in response!');
      }
    } catch (error) {
      console.error('Error fetching payment history:', error);
      Alert.alert('Error', 'Failed to load payment history');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchPaymentHistory(true);
  };

  const loadMore = () => {
    console.log('📄 loadMore called:', { 
      loadingMore, 
      current_page: pagination.current_page, 
      last_page: pagination.last_page,
      hasMorePages: pagination.current_page < pagination.last_page
    });
    if (!loadingMore && pagination.current_page < pagination.last_page) {
      console.log('📄 Loading next page...');
      fetchPaymentHistory(false);
    } else {
      console.log('⚠️ Cannot load more:', { loadingMore, atLastPage: pagination.current_page >= pagination.last_page });
    }
  };

  const hasMorePages = pagination.current_page < pagination.last_page;

  const getStatusColor = (status) => {
    switch (status) {
      case 'success':
        return '#4CAF50';
      case 'failed':
        return '#F44336';
      case 'pending':
        return '#FF9800';
      default:
        return '#999';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return 'check-circle';
      case 'failed':
        return 'cancel';
      case 'pending':
        return 'schedule';
      default:
        return 'info';
    }
  };

  const renderPaymentCard = (payment) => (
    <View key={payment.id} style={styles.paymentCard}>
      <View style={styles.paymentHeader}>
        <View style={styles.iconContainer}>
          <MaterialIcons
            name={getStatusIcon(payment.status)}
            size={24}
            color={getStatusColor(payment.status)}
          />
        </View>
        <View style={styles.paymentInfo}>
          <Text style={styles.propertyName} numberOfLines={1}>
            {payment.rent?.property?.title || 'Property Payment'}
          </Text>
          <Text style={styles.paymentDate}>
            {new Date(payment.processed_at || payment.created_at).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </Text>
        </View>
        <View style={styles.amountContainer}>
          <Text style={styles.amountText}>
            GMD {payment.amount_paid?.toLocaleString()}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(payment.status) }]}>
            <Text style={styles.statusText}>{payment.status}</Text>
          </View>
        </View>
      </View>

      <View style={styles.paymentDetails}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Reference:</Text>
          <Text style={styles.detailValue} numberOfLines={1}>
            {payment.reference}
          </Text>
        </View>
        
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Payment Method:</Text>
          <Text style={styles.detailValue}>
            {payment.payment_method === 'modempay' ? 'ModemPay' : payment.payment_method}
          </Text>
        </View>

        {payment.metadata?.period && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Period:</Text>
            <Text style={styles.detailValue}>{payment.metadata.period}</Text>
          </View>
        )}
      </View>

      {payment.status === 'pending' && (
        <TouchableOpacity
          style={styles.checkStatusButton}
          onPress={() => handleCheckStatus(payment.reference)}
        >
          <MaterialIcons name="refresh" size={16} color="#4CAF50" />
          <Text style={styles.checkStatusText}>Check Status</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const handleCheckStatus = async (reference) => {
    try {
      const response = await paymentService.checkPaymentStatus(reference);
      Alert.alert(
        'Payment Status',
        `Status: ${response.status}\nAmount: GMD ${response.amount?.toLocaleString()}`,
        [
          {
            text: 'OK',
            onPress: () => fetchPaymentHistory(),
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to check payment status');
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading payment history...</Text>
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
        <Text style={styles.headerTitle}>Payment History</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Status Filter Tabs */}
      <View style={styles.filterContainer}>
        <Text style={styles.filterLabel}>Status:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {['all', 'success', 'pending', 'failed'].map((filterOption) => (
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

      {/* Role Filter Tabs */}
      <View style={styles.filterContainer}>
        <Text style={styles.filterLabel}>Role:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {['all', 'tenant', 'landlord'].map((roleOption) => (
            <TouchableOpacity
              key={roleOption}
              style={[
                styles.filterTab,
                roleFilter === roleOption && styles.filterTabActive,
              ]}
              onPress={() => setRoleFilter(roleOption)}
            >
              <Text
                style={[
                  styles.filterTabText,
                  roleFilter === roleOption && styles.filterTabTextActive,
                ]}
              >
                {roleOption.charAt(0).toUpperCase() + roleOption.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Payments List */}
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Pagination Info */}
        {pagination.total > 0 && (
          <View style={styles.paginationInfo}>
            <Text style={styles.paginationText}>
              Showing {payments.length} of {pagination.total} payments
            </Text>
          </View>
        )}

        {payments.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialIcons name="receipt" size={80} color="#ccc" />
            <Text style={styles.emptyText}>No payment history</Text>
            <Text style={styles.emptySubtext}>
              {filter === 'all'
                ? 'You have no payment records yet'
                : `No ${filter} payments at the moment`}
            </Text>
          </View>
        ) : (
          <View style={styles.paymentsList}>
            {payments.map(renderPaymentCard)}
            
            {/* Load More Button */}
            {hasMorePages && (
              <TouchableOpacity
                style={styles.loadMoreButton}
                onPress={loadMore}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color="#4CAF50" />
                ) : (
                  <>
                    <MaterialIcons name="expand-more" size={20} color="#4CAF50" />
                    <Text style={styles.loadMoreText}>
                      Load More ({pagination.total - payments.length} remaining)
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}
            
            {/* End of List Indicator */}
            {!hasMorePages && payments.length > 0 && (
              <View style={styles.endOfListContainer}>
                <Text style={styles.endOfListText}>
                  That's all your payments
                </Text>
              </View>
            )}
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
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  filterContainer: {
    backgroundColor: 'white',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginRight: 10,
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
  paymentsList: {
    padding: 15,
  },
  paymentCard: {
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
  paymentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  paymentInfo: {
    flex: 1,
  },
  propertyName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  paymentDate: {
    fontSize: 13,
    color: '#666',
  },
  amountContainer: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusText: {
    color: 'white',
    fontSize: 11,
    fontWeight: 'bold',
    textTransform: 'capitalize',
  },
  paymentDetails: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  detailLabel: {
    fontSize: 13,
    color: '#666',
  },
  detailValue: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
    marginLeft: 10,
  },
  checkStatusButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  checkStatusText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '500',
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
  paginationInfo: {
    backgroundColor: '#E8F5E9',
    paddingVertical: 8,
    paddingHorizontal: 15,
    marginHorizontal: 15,
    marginTop: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  paginationText: {
    fontSize: 13,
    color: '#4CAF50',
    fontWeight: '500',
  },
  loadMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    borderRadius: 10,
    paddingVertical: 15,
    marginTop: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
  },
  loadMoreText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  endOfListContainer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  endOfListText: {
    fontSize: 13,
    color: '#999',
    fontStyle: 'italic',
  },
});

export default PaymentHistoryScreen;
