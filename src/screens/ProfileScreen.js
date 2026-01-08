import React from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuthStore } from '../store';
import { subscriptionService, paymentService } from '../services';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const ProfileScreen = ({ navigation }) => {
  const { user, logout } = useAuthStore();
  const [subscription, setSubscription] = React.useState(null);
  const [tenantPayments, setTenantPayments] = React.useState([]);
  const [landlordPayments, setLandlordPayments] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [paymentsLoading, setPaymentsLoading] = React.useState(true);

  React.useEffect(() => {
    loadSubscription();
    loadPaymentHistory();
  }, []);

  const loadSubscription = async () => {
    try {
      const data = await subscriptionService.getCurrentSubscription();
      setSubscription(data?.subscription);
    } catch (error) {
      console.error('Failed to load subscription:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadPaymentHistory = async () => {
    setPaymentsLoading(true);
    try {
      // Fetch tenant payment history
      const tenantPaymentsData = await paymentService.getPaymentHistory({ tenant_id: user.id });
      setTenantPayments(tenantPaymentsData?.data || []);
      // Fetch landlord payment history
      const landlordPaymentsData = await paymentService.getPaymentHistory({ landlord_id: user.id });
      setLandlordPayments(landlordPaymentsData?.data || []);
    } catch (error) {
      // Handle error
    } finally {
      setPaymentsLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            // Navigation will automatically reset to Login screen
          },
        },
      ],
      { cancelable: true }
    );
  };

  const handleManageSubscription = () => {
    navigation.navigate('PlanSelection');
  };

  const handleDownloadReceipt = async (paymentId, type = 'pdf') => {
    try {
      let fileUri;
      if (type === 'pdf') {
        const response = await paymentService.downloadReceiptPdf(paymentId);
        fileUri = FileSystem.cacheDirectory + `receipt_${paymentId}.pdf`;
        await FileSystem.writeAsStringAsync(fileUri, response, { encoding: FileSystem.EncodingType.Base64 });
      } else {
        const response = await paymentService.downloadReceiptJson(paymentId);
        fileUri = FileSystem.cacheDirectory + `receipt_${paymentId}.json`;
        await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(response), { encoding: FileSystem.EncodingType.UTF8 });
      }
      await Sharing.shareAsync(fileUri);
    } catch (error) {
      Alert.alert('Download Failed', 'Could not download receipt.');
    }
  };

  const menuItems = [
        {
          icon: 'bolt',
          title: 'NAWEC Calculator',
          subtitle: 'Preview units and track tokens',
          onPress: () => navigation.push('Nawec'),
        },
    {
      icon: 'person',
      title: 'Account Settings',
      subtitle: 'Update your personal information',
      onPress: () => navigation.navigate('AccountSettings'),
    },
    {
      icon: 'home-work',
      title: 'My Properties',
      subtitle: 'Manage your listed properties',
      onPress: () => navigation.navigate('MyProperties'),
    },
    {
      icon: 'card-membership',
      title: 'Subscription',
      subtitle: subscription ? `${subscription.plan_name} Plan` : 'No active subscription',
      onPress: handleManageSubscription,
    },
    {
      icon: 'notifications',
      title: 'Notifications',
      subtitle: 'Manage notification preferences',
      onPress: () => navigation.navigate('NotificationSettings'),
    },
    {
      icon: 'help',
      title: 'Help & Support',
      subtitle: 'Get help or contact support',
      onPress: () => navigation.navigate('HelpSupport'),
    },
    {
      icon: 'privacy-tip',
      title: 'Privacy Policy',
      subtitle: 'View our privacy policy',
      onPress: () => navigation.navigate('PrivacyPolicy'),
    },
  ];

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.avatarContainer}>
            <MaterialIcons name="account-circle" size={80} color="#4CAF50" />
          </View>
          <Text style={styles.userName}>{user?.name || 'User'}</Text>
          <Text style={styles.userEmail}>{user?.email || ''}</Text>
          {subscription && (
            <View style={styles.subscriptionBadge}>
              <MaterialIcons name="stars" size={16} color="#fff" />
              <Text style={styles.subscriptionText}>{subscription.plan_name}</Text>
            </View>
          )}
        </View>

        {/* Subscription Info */}
        {subscription && (
          <View style={styles.subscriptionCard}>
            <View style={styles.subscriptionHeader}>
              <MaterialIcons name="card-membership" size={24} color="#4CAF50" />
              <Text style={styles.subscriptionTitle}>Subscription Status</Text>
            </View>
            <View style={styles.subscriptionDetails}>
              <View style={styles.subscriptionRow}>
                <Text style={styles.subscriptionLabel}>Plan:</Text>
                <Text style={styles.subscriptionValue}>{subscription.plan_name}</Text>
              </View>
              <View style={styles.subscriptionRow}>
                <Text style={styles.subscriptionLabel}>Properties Posted:</Text>
                <Text style={styles.subscriptionValue}>
                  {subscription.properties_posted} / {subscription.max_properties === -1 ? '∞' : subscription.max_properties}
                </Text>
              </View>
              <View style={styles.subscriptionRow}>
                <Text style={styles.subscriptionLabel}>Status:</Text>
                <Text style={[styles.subscriptionValue, styles.statusActive]}>
                  {subscription.status.toUpperCase()}
                </Text>
              </View>
              <View style={styles.subscriptionRow}>
                <Text style={styles.subscriptionLabel}>Expires:</Text>
                <Text style={styles.subscriptionValue}>
                  {new Date(subscription.end_date).toLocaleDateString()}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.upgradeButton}
              onPress={handleManageSubscription}
            >
              <Text style={styles.upgradeButtonText}>Manage Subscription</Text>
              <MaterialIcons name="arrow-forward" size={20} color="#4CAF50" />
            </TouchableOpacity>
          </View>
        )}

        {/* Menu Items */}
        <View style={styles.menuSection}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.menuItem}
              onPress={item.onPress}
            >
              <View style={styles.menuItemLeft}>
                <View style={styles.menuIconContainer}>
                  <MaterialIcons name={item.icon} size={24} color="#4CAF50" />
                </View>
                <View style={styles.menuItemContent}>
                  <Text style={styles.menuItemTitle}>{item.title}</Text>
                  <Text style={styles.menuItemSubtitle}>{item.subtitle}</Text>
                </View>
              </View>
              <MaterialIcons name="chevron-right" size={24} color="#ccc" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Payment History Section */}
        <View style={styles.menuSection}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', margin: 15 }}>Payment History</Text>
          {paymentsLoading ? (
            <Text style={{ margin: 15 }}>Loading...</Text>
          ) : (
            <>
              <Text style={{ marginLeft: 15, fontWeight: '600' }}>As Tenant</Text>
              {tenantPayments.length === 0 ? (
                <Text style={{ marginLeft: 15 }}>No payments found.</Text>
              ) : (
                tenantPayments.map((payment) => (
                  <View key={payment.id} style={styles.menuItem}>
                    <Text>GMD {payment.amount_paid} - {payment.status} - {payment.processed_at}</Text>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity onPress={() => handleDownloadReceipt(payment.id, 'pdf')}>
                        <Text style={{ color: '#4CAF50' }}>Download PDF</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDownloadReceipt(payment.id, 'json')}>
                        <Text style={{ color: '#2196F3' }}>Download JSON</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
              <Text style={{ marginLeft: 15, fontWeight: '600', marginTop: 10 }}>As Landlord</Text>
              {landlordPayments.length === 0 ? (
                <Text style={{ marginLeft: 15 }}>No payments found.</Text>
              ) : (
                landlordPayments.map((payment) => (
                  <View key={payment.id} style={styles.menuItem}>
                    <Text>GMD {payment.amount_paid} - {payment.status} - {payment.processed_at}</Text>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity onPress={() => handleDownloadReceipt(payment.id, 'pdf')}>
                        <Text style={{ color: '#4CAF50' }}>Download PDF</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDownloadReceipt(payment.id, 'json')}>
                        <Text style={{ color: '#2196F3' }}>Download JSON</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </>
          )}
        </View>

        {/* Shortcut Button to Properties & Payment */}
        <View style={{margin: 20, alignItems: 'center'}}>
          <TouchableOpacity
            style={{
              backgroundColor: '#1976D2',
              padding: 16,
              borderRadius: 10,
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: 10,
              width: '100%',
              justifyContent: 'center',
            }}
            onPress={() => navigation.navigate('MyProperties')}
          >
            <MaterialIcons name="home" size={24} color="#fff" style={{marginRight: 8}} />
            <Text style={{color: '#fff', fontWeight: 'bold', fontSize: 16}}>View My Properties</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{
              backgroundColor: '#4CAF50',
              padding: 16,
              borderRadius: 10,
              flexDirection: 'row',
              alignItems: 'center',
              width: '100%',
              justifyContent: 'center',
            }}
            onPress={() => navigation.navigate('PaymentScreen', {
              rentId: tenantPayments[0]?.rent_id || null,
              amount: tenantPayments[0]?.amount_due || 0,
              propertyName: tenantPayments[0]?.property_name || '',
              dueDate: tenantPayments[0]?.due_date || '',
              period: tenantPayments[0]?.period || '',
            })}
            disabled={tenantPayments.length === 0}
          >
            <MaterialIcons name="payment" size={24} color="#fff" style={{marginRight: 8}} />
            <Text style={{color: '#fff', fontWeight: 'bold', fontSize: 16}}>Make Payment</Text>
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <MaterialIcons name="logout" size={24} color="#d32f2f" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>

        {/* App Version */}
        <Text style={styles.versionText}>Version 1.0.0</Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#fff',
    alignItems: 'center',
    paddingVertical: 30,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  avatarContainer: {
    marginBottom: 15,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  userEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  subscriptionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 5,
  },
  subscriptionText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  subscriptionCard: {
    backgroundColor: '#fff',
    margin: 15,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  subscriptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    gap: 10,
  },
  subscriptionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  subscriptionDetails: {
    marginBottom: 15,
  },
  subscriptionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  subscriptionLabel: {
    fontSize: 14,
    color: '#666',
  },
  subscriptionValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  statusActive: {
    color: '#4CAF50',
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 8,
    gap: 8,
  },
  upgradeButtonText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
  },
  menuSection: {
    backgroundColor: '#fff',
    marginTop: 15,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#eee',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 15,
  },
  menuIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  menuItemSubtitle: {
    fontSize: 12,
    color: '#666',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 15,
    marginTop: 20,
    marginBottom: 10,
    paddingVertical: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d32f2f',
    gap: 10,
  },
  logoutText: {
    color: '#d32f2f',
    fontSize: 16,
    fontWeight: '600',
  },
  versionText: {
    textAlign: 'center',
    color: '#999',
    fontSize: 12,
    marginVertical: 20,
  },
});

export default ProfileScreen;
