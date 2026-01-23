import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import { reportingService } from '../services';
import { useAuthStore } from '../store';

const ReportsScreen = ({ navigation }) => {
  const [reportType, setReportType] = useState('market'); // Default to market (available for all users)
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState('month');
  const [properties, setProperties] = useState([]);
  const [selectedProperty, setSelectedProperty] = useState('all');
  const { user, token } = useAuthStore((state) => ({
    user: state.user,
    token: state.token,
  }));

  useEffect(() => {
    if (user && token && user.role === 'landlord') {
      loadLandlordProperties();
    }
  }, [user, token]);

  useEffect(() => {
    if (user && token) {
      loadReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportType, dateRange, selectedProperty, user, token]);

  const loadLandlordProperties = async () => {
    try {
      const response = await reportingService.getLandlordProperties();
      if (response?.success && response?.data) {
        setProperties(response.data);
      }
    } catch (error) {
      console.error('Failed to load properties:', error);
    }
  };

  const loadReport = async () => {
    try {
      setLoading(true);
      const params = {};
      
      // Calculate date range
      const endDate = new Date();
      let startDate;
      if (dateRange === 'month') {
        startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      } else if (dateRange === 'quarter') {
        startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      } else {
        startDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
      }
      
      params.start_date = startDate.toISOString().split('T')[0];
      params.end_date = endDate.toISOString().split('T')[0];
      
      // Add property filter if selected
      if (selectedProperty !== 'all') {
        params.property_id = selectedProperty;
      }

      let response;
      if (reportType === 'market') {
        response = await reportingService.getMarketReport(params);
      } else if (reportType === 'landlord' && user?.role === 'landlord') {
        // Only fetch landlord report if user is actually a landlord
        response = await reportingService.getLandlordReport(params);
      } else if (reportType === 'landlord' && user?.role !== 'landlord') {
        // Tenant trying to access landlord report - switch to market report
        console.warn('Tenant cannot access landlord reports, switching to market report');
        setReportType('market');
        return;
      }
      
      console.log('Report loaded:', response);
      setReport(response?.data || response);
    } catch (error) {
      console.error('Failed to load report:', error);
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  const renderLandlordReport = () => {
    if (!report) {
      return (
        <View style={styles.emptyState}>
          <MaterialIcons name="assessment" size={64} color="#ccc" />
          <Text style={styles.emptyText}>No report data available</Text>
          <Text style={styles.emptySubtext}>Try changing the date range or property filter</Text>
        </View>
      );
    }

    const summary = report.summary || {};
    const performance = Array.isArray(report.property_performance) ? report.property_performance : [];
    const payments = Array.isArray(report.payment_details) ? report.payment_details : [];
    const taxBreakdown = report.tax_breakdown || {};

    return (
      <View>
        {/* Financial Summary with Tax */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Financial Summary</Text>
          <View style={styles.statsGrid}>
            <View style={[styles.statBox, styles.statBoxRevenue]}>
              <Text style={styles.statLabel}>Total Revenue</Text>
              <Text style={styles.statValue}>
                GMD {(summary.total_revenue || 0).toLocaleString()}
              </Text>
            </View>
            <View style={[styles.statBox, styles.statBoxTax]}>
              <Text style={styles.statLabel}>Tax Due (15%)</Text>
              <Text style={[styles.statValue, styles.statValueTax]}>
                GMD {(summary.total_tax_due || 0).toLocaleString()}
              </Text>
            </View>
            <View style={[styles.statBox, styles.statBoxNet]}>
              <Text style={styles.statLabel}>Net Income</Text>
              <Text style={[styles.statValue, styles.statValueNet]}>
                GMD {(summary.net_income || 0).toLocaleString()}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Pending</Text>
              <Text style={[styles.statValue, styles.statValueWarning]}>
                GMD {(summary.total_pending || 0).toLocaleString()}
              </Text>
            </View>
          </View>
        </View>

        {/* Property Stats */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Property Overview</Text>
          <View style={styles.statsRow}>
            <View style={styles.infoBox}>
              <MaterialIcons name="home" size={24} color="#4CAF50" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Total Properties</Text>
                <Text style={styles.infoValue}>{summary.total_properties || 0}</Text>
              </View>
            </View>
            <View style={styles.infoBox}>
              <MaterialIcons name="check-circle" size={24} color="#2196F3" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Active Listings</Text>
                <Text style={styles.infoValue}>{summary.active_listings || 0}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Tax Breakdown */}
        {taxBreakdown && taxBreakdown.tax_rate && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <MaterialIcons name="receipt" size={20} color="#FF9800" />
              <Text style={styles.sectionTitle}>Tax Breakdown</Text>
            </View>
            <View style={styles.taxCard}>
              <View style={styles.taxRow}>
                <Text style={styles.taxLabel}>Tax Rate</Text>
                <Text style={styles.taxValue}>{taxBreakdown.tax_rate}%</Text>
              </View>
              <View style={styles.taxRow}>
                <Text style={styles.taxLabel}>Taxable Income</Text>
                <Text style={styles.taxValue}>
                  GMD {(taxBreakdown.taxable_income || 0).toLocaleString()}
                </Text>
              </View>
              <View style={styles.taxRow}>
                <Text style={styles.taxLabel}>Tax Amount</Text>
                <Text style={[styles.taxValue, styles.taxHighlight]}>
                  GMD {(taxBreakdown.tax_amount || 0).toLocaleString()}
                </Text>
              </View>
              <View style={[styles.taxRow, styles.taxRowTotal]}>
                <Text style={styles.taxLabelTotal}>Net After Tax</Text>
                <Text style={styles.taxValueTotal}>
                  GMD {(taxBreakdown.net_after_tax || 0).toLocaleString()}
                </Text>
              </View>
              {taxBreakdown.note && (
                <Text style={styles.taxNote}>{taxBreakdown.note}</Text>
              )}
            </View>
          </View>
        )}

        {/* Property Performance */}
        {performance.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Property Performance</Text>
            {performance.map((prop, index) => (
              <View key={prop?.property_id || index} style={styles.propertyCard}>
                <View style={styles.propertyHeader}>
                  <View style={styles.propertyInfo}>
                    <Text style={styles.propertyTitle}>{prop?.property || 'Unknown'}</Text>
                    <Text style={styles.propertyLocation}>{prop?.location || 'N/A'}</Text>
                  </View>
                  <View style={styles.propertyRevenue}>
                    <Text style={styles.propertyRevenueLabel}>Revenue</Text>
                    <Text style={styles.propertyRevenueValue}>
                      GMD {(prop?.revenue || 0).toLocaleString()}
                    </Text>
                  </View>
                </View>
                
                <View style={styles.propertyMetrics}>
                  <View style={styles.metricItem}>
                    <MaterialIcons name="visibility" size={16} color="#666" />
                    <Text style={styles.metricText}>{prop?.views || 0} views</Text>
                  </View>
                  <View style={styles.metricItem}>
                    <MaterialIcons name="mail" size={16} color="#666" />
                    <Text style={styles.metricText}>{prop?.inquiries || 0} inquiries</Text>
                  </View>
                  <View style={styles.metricItem}>
                    <MaterialIcons name="payment" size={16} color="#4CAF50" />
                    <Text style={styles.metricText}>
                      {prop?.paid_payments || 0}/{prop?.total_payments || 0} paid
                    </Text>
                  </View>
                </View>
                
                {prop?.pending_amount > 0 && (
                  <View style={styles.pendingBadge}>
                    <MaterialIcons name="warning" size={14} color="#FF9800" />
                    <Text style={styles.pendingText}>
                      GMD {(prop.pending_amount || 0).toLocaleString()} pending
                    </Text>
                  </View>
                )}
                
                <View style={styles.propertyFinancials}>
                  <View style={styles.financialItem}>
                    <Text style={styles.financialLabel}>Tax Due</Text>
                    <Text style={styles.financialValue}>
                      GMD {(prop?.tax_due || 0).toLocaleString()}
                    </Text>
                  </View>
                  <View style={styles.financialItem}>
                    <Text style={styles.financialLabel}>Net Income</Text>
                    <Text style={[styles.financialValue, styles.financialNet]}>
                      GMD {(prop?.net_income || 0).toLocaleString()}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Recent Payments */}
        {payments.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Payments</Text>
            {payments.slice(0, 10).map((payment, index) => (
              <View key={index} style={styles.paymentCard}>
                <View style={styles.paymentHeader}>
                  <Text style={styles.paymentProperty}>{payment.property}</Text>
                  <View style={[
                    styles.statusBadge,
                    payment.status === 'paid' && styles.statusPaid,
                    payment.status === 'pending' && styles.statusPending,
                    payment.status === 'failed' && styles.statusFailed,
                  ]}>
                    <Text style={styles.statusText}>{payment.status}</Text>
                  </View>
                </View>
                <Text style={styles.paymentTenant}>Tenant: {payment.tenant}</Text>
                <View style={styles.paymentFooter}>
                  <Text style={styles.paymentAmount}>
                    GMD {(payment.amount || 0).toLocaleString()}
                  </Text>
                  <Text style={styles.paymentDate}>
                    {payment.payment_date || payment.due_date || 'N/A'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  const renderMarketReport = () => {
    if (!report) {
      return (
        <View style={styles.emptyState}>
          <MaterialIcons name="assessment" size={64} color="#ccc" />
          <Text style={styles.emptyText}>No market data available</Text>
        </View>
      );
    }

    const overview = report.market_overview || {};
    const demand = report.demand_analysis || {};
    const zones = Array.isArray(report.zone_comparison) ? report.zone_comparison : [];

    return (
      <View>
        {/* Market Overview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Market Overview</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Total Properties</Text>
              <Text style={styles.statValue}>
                {overview.total_properties_listed || 0}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Rented</Text>
              <Text style={styles.statValue}>{overview.properties_rented || 0}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Vacancy Rate</Text>
              <Text style={styles.statValue}>{overview.vacancy_rate || 0}%</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Total Revenue</Text>
              <Text style={styles.statValue}>
                GMD {(overview.total_revenue || 0).toLocaleString()}
              </Text>
            </View>
          </View>
        </View>

        {/* Demand Analysis */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Demand Analysis</Text>
          <View style={styles.analysisBox}>
            <View style={styles.analysisRow}>
              <Text style={styles.analysisLabel}>Total Views</Text>
              <Text style={styles.analysisValue}>{demand.total_views || 0}</Text>
            </View>
            <View style={styles.analysisRow}>
              <Text style={styles.analysisLabel}>Total Inquiries</Text>
              <Text style={styles.analysisValue}>{demand.total_inquiries || 0}</Text>
            </View>
            <View style={styles.analysisRow}>
              <Text style={styles.analysisLabel}>Conversion Rate</Text>
              <Text style={styles.analysisValue}>{demand.conversion_rate || 0}%</Text>
            </View>
          </View>
        </View>

        {/* Zone Comparison */}
        {zones.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top Zones</Text>
            {zones.slice(0, 5).map((zone, index) => (
              <View key={zone?.zone_name || index} style={styles.zoneCard}>
                <View>
                  <Text style={styles.zoneName}>{zone?.zone_name || 'Unknown'}</Text>
                  <Text style={styles.zoneSubtitle}>
                    {zone?.listings_count || 0} properties
                  </Text>
                </View>
                <View style={styles.zoneStats}>
                  <View style={styles.occupancyBadge}>
                    <Text style={styles.occupancyText}>
                      {zone?.occupancy_rate || 0}% occupied
                    </Text>
                  </View>
                  <Text style={styles.zonePrice}>
                    GMD {(zone?.avg_price || 0).toLocaleString()}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  // Role-based access check
  if (!user || !token) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Reports & Analytics</Text>
        </View>
        <View style={styles.authContainer}>
          <MaterialIcons name="lock" size={48} color="#999" />
          <Text style={styles.authTitle}>Sign In Required</Text>
          <Text style={styles.authMessage}>
            Please log in to view reports and analytics
          </Text>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => navigation.navigate('Auth', { screen: 'Login' })}
          >
            <Text style={styles.loginButtonText}>Go to Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Check if user is landlord for all reports (both landlord and market)
  if (user.role !== 'landlord') {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Reports & Analytics</Text>
        </View>
        <View style={styles.authContainer}>
          <MaterialIcons name="error-outline" size={48} color="#FF9800" />
          <Text style={styles.authTitle}>Landlord Access Only</Text>
          <Text style={styles.authMessage}>
            Only landlords can access reports and analytics. These features help landlords track their property performance, revenue, and market insights.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reports & Analytics</Text>
      </View>

      {/* Report Type Selector */}
      <View style={styles.selectorContainer}>
        <View style={styles.buttonGroup}>
          {/* Only show "My Properties" option for landlords */}
          {user?.role === 'landlord' && (
            <TouchableOpacity
              style={[
                styles.reportButton,
                reportType === 'landlord' && styles.reportButtonActive,
              ]}
              onPress={() => setReportType('landlord')}
            >
              <Text
                style={[
                  styles.reportButtonText,
                  reportType === 'landlord' && styles.reportButtonTextActive,
                ]}
              >
                My Properties
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[
              styles.reportButton,
              reportType === 'market' && styles.reportButtonActive,
            ]}
            onPress={() => setReportType('market')}
          >
            <Text
              style={[
                styles.reportButtonText,
                reportType === 'market' && styles.reportButtonTextActive,
              ]}
            >
              Market
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Property Filter (Both Reports - Landlord Only) */}
      {user.role === 'landlord' && properties.length > 0 && (
        <View style={styles.filterContainer}>
          <Text style={styles.filterLabel}>Filter by Property:</Text>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={selectedProperty}
              onValueChange={(itemValue) => setSelectedProperty(itemValue)}
              style={styles.picker}
            >
              <Picker.Item label="All Properties" value="all" />
              {properties.map((prop) => (
                <Picker.Item
                  key={prop.id}
                  label={prop.title}
                  value={prop.id.toString()}
                />
              ))}
            </Picker>
          </View>
        </View>
      )}

      {/* Date Range Selector */}
      <View style={styles.dateSelector}>
        {['month', 'quarter', 'year'].map((range) => (
          <TouchableOpacity
            key={range}
            style={[
              styles.dateButton,
              dateRange === range && styles.dateButtonActive,
            ]}
            onPress={() => setDateRange(range)}
          >
            <Text
              style={[
                styles.dateButtonText,
                dateRange === range && styles.dateButtonTextActive,
              ]}
            >
              {range === 'month' ? 'Last 30 Days' : range === 'quarter' ? 'Last 90 Days' : 'Last Year'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Report Content */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.loadingText}>Loading report...</Text>
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {reportType === 'market' ? renderMarketReport() : renderLandlordReport()}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  authContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  authTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  authMessage: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  loginButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 8,
  },
  loginButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  selectorContainer: {
    backgroundColor: 'white',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  reportButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
  },
  reportButtonActive: {
    backgroundColor: '#4CAF50',
  },
  reportButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  reportButtonTextActive: {
    color: 'white',
  },
  filterContainer: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: '#f9f9f9',
  },
  picker: {
    height: 50,
  },
  dateSelector: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  dateButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  dateButtonActive: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  dateButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  dateButtonTextActive: {
    color: 'white',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#999',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 13,
    color: '#ccc',
    marginTop: 8,
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
    marginLeft: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statBox: {
    width: '48%',
    backgroundColor: '#F1F8F4',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
  },
  statBoxRevenue: {
    backgroundColor: '#E8F5E9',
  },
  statBoxTax: {
    backgroundColor: '#FFF3E0',
  },
  statBoxNet: {
    backgroundColor: '#E3F2FD',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 6,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  statValueTax: {
    color: '#FF9800',
  },
  statValueNet: {
    color: '#2196F3',
  },
  statValueWarning: {
    color: '#F44336',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  infoBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
  },
  infoContent: {
    marginLeft: 12,
  },
  infoLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  taxCard: {
    backgroundColor: '#FFF9F5',
    borderRadius: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FFE0CC',
  },
  taxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FFE0CC',
  },
  taxRowTotal: {
    borderBottomWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#FF9800',
    marginTop: 8,
    paddingTop: 12,
  },
  taxLabel: {
    fontSize: 13,
    color: '#666',
  },
  taxValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  taxHighlight: {
    color: '#FF9800',
  },
  taxLabelTotal: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  taxValueTotal: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2196F3',
  },
  taxNote: {
    fontSize: 11,
    color: '#999',
    fontStyle: 'italic',
    marginTop: 8,
  },
  propertyCard: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 14,
  },
  propertyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  propertyInfo: {
    flex: 1,
  },
  propertyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  propertyLocation: {
    fontSize: 12,
    color: '#999',
  },
  propertyRevenue: {
    alignItems: 'flex-end',
  },
  propertyRevenueLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 2,
  },
  propertyRevenueValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  propertyMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  metricText: {
    fontSize: 11,
    color: '#666',
    marginLeft: 6,
  },
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  pendingText: {
    fontSize: 11,
    color: '#F57C00',
    fontWeight: '600',
    marginLeft: 6,
  },
  propertyFinancials: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  financialItem: {
    flex: 1,
  },
  financialLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 4,
  },
  financialValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  financialNet: {
    color: '#2196F3',
  },
  paymentCard: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  paymentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  paymentProperty: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusPaid: {
    backgroundColor: '#E8F5E9',
  },
  statusPending: {
    backgroundColor: '#FFF3E0',
  },
  statusFailed: {
    backgroundColor: '#FFEBEE',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  paymentTenant: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  paymentFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentAmount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  paymentDate: {
    fontSize: 11,
    color: '#999',
  },
  analysisBox: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
  },
  analysisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  analysisLabel: {
    fontSize: 13,
    color: '#666',
  },
  analysisValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  zoneCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  zoneName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  zoneSubtitle: {
    fontSize: 11,
    color: '#999',
  },
  zoneStats: {
    alignItems: 'flex-end',
  },
  occupancyBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 6,
  },
  occupancyText: {
    fontSize: 11,
    color: '#2E7D32',
    fontWeight: '600',
  },
  zonePrice: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },
});

export default ReportsScreen;
