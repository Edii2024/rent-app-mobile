import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  SegmentedControlIOS,
  Platform,
  TextInput,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { reportingService } from '../services';
import { useAuthStore } from '../store';

const ReportsScreen = ({ navigation }) => {
  const [reportType, setReportType] = useState('market'); // 'market', 'landlord', 'tax'
  const [taxPropertyId, setTaxPropertyId] = useState(''); // For selecting property for tax report
  const [taxYear, setTaxYear] = useState(new Date().getFullYear());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState('month');
  const { user, token } = useAuthStore((state) => ({
    user: state.user,
    token: state.token,
  }));


  useEffect(() => {
    if (user && token) {
      if (reportType === 'tax') {
        loadTaxReport();
      } else {
        loadReport();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportType, dateRange, user, token, taxPropertyId, taxYear]);

  const loadReport = async () => {
    try {
      setLoading(true);
      const params = {};
      if (dateRange === 'month') {
        params.start_date = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      } else if (dateRange === 'quarter') {
        params.start_date = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      } else {
        params.start_date = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
      }

      let data;
      if (reportType === 'market') {
        data = await reportingService.getMarketReport(params);
      } else if (reportType === 'landlord') {
        data = await reportingService.getLandlordReport(params);
      }
      setReport(data);
    } catch (error) {
      console.error('Failed to load report:', error);
    } finally {
      setLoading(false);
    }
  };

  // Load tax report
  const loadTaxReport = async () => {
    if (!taxPropertyId) return;
    try {
      setLoading(true);
      const data = await reportingService.getTaxReport(taxPropertyId, taxYear);
      setReport(data);
    } catch (error) {
      console.error('Failed to load tax report:', error);
    } finally {
      setLoading(false);
    }
  };

  // Render tax report
  const renderTaxReport = () => {
    if (!report) return <Text>No tax report available.</Text>;
    const residential = report.residential || { gross: 0, tax_due: 0 };
    const commercial = report.commercial || { gross: 0, tax_due: 0 };
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tax Summary Report</Text>
        <Text>Property: {report.property_name}</Text>
        <Text>Year: {report.year}</Text>
        <Text>Classification: {report.classification}</Text>
        <Text>Gross Residential: {residential.gross}</Text>
        <Text>Gross Commercial: {commercial.gross}</Text>
        <Text>Tax Due (Residential): {residential.tax_due}</Text>
        <Text>Tax Due (Commercial): {commercial.tax_due}</Text>
        <Text>Total Tax Due: {report.total_tax_due}</Text>
        <Text>Quarterly Tax Due:</Text>
        {report.quarterly_tax_due && Object.entries(report.quarterly_tax_due).map(([q, v]) => (
          <Text key={q}>{q}: {v}</Text>
        ))}
      </View>
    );
  };

  const renderMarketReport = () => {
    if (!report) return null;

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
              <Text style={styles.statLabel}>Rented Properties</Text>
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
              <Text style={styles.analysisValue}>
                {demand.total_inquiries || 0}
              </Text>
            </View>
            <View style={styles.analysisRow}>
              <Text style={styles.analysisLabel}>Conversion Rate</Text>
              <Text style={styles.analysisValue}>
                {demand.conversion_rate || 0}%
              </Text>
            </View>
          </View>
        </View>

        {/* Zone Comparison */}
        {zones.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Zone Performance</Text>
            {zones.slice(0, 5).map((zone, index) => (
              <View key={zone?.zone_name || index} style={styles.zoneCard}>
                <View>
                  <Text style={styles.zoneName}>{zone?.zone_name || 'Unknown Zone'}</Text>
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

  const renderLandlordReport = () => {
    if (!report) return null;

    const summary = report.summary || {};
    const performance = Array.isArray(report.property_performance) ? report.property_performance : [];

    return (
      <View>
        {/* Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Summary</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Properties</Text>
              <Text style={styles.statValue}>{summary.total_properties || 0}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Active</Text>
              <Text style={styles.statValue}>
                {summary.active_listings || 0}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Total Revenue</Text>
              <Text style={styles.statValue}>
                GMD {(summary.total_revenue || 0).toLocaleString()}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Avg Rent</Text>
              <Text style={styles.statValue}>
                GMD {(summary.average_rent || 0).toLocaleString()}
              </Text>
            </View>
          </View>
        </View>

        {/* Property Performance */}
        {performance.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Property Performance</Text>
            {performance.map((prop, index) => (
              <View key={prop?.property_id || index} style={styles.propertyCard}>
                <View>
                  <Text style={styles.propertyTitle}>{prop?.property || 'Unknown Property'}</Text>
                  <Text style={styles.propertyLocation}>
                    {prop?.location || 'Unknown Location'}
                  </Text>
                </View>
                <View style={styles.propertyMetrics}>
                  <View style={styles.metricBadge}>
                    <MaterialIcons name="visibility" size={14} color="#666" />
                    <Text style={styles.metricText}>{prop?.views || 0} views</Text>
                  </View>
                  <View style={styles.metricBadge}>
                    <MaterialIcons name="mail" size={14} color="#666" />
                    <Text style={styles.metricText}>
                      {prop?.inquiries || 0} inquiries
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reports & Analytics</Text>
      </View>

      {/* Authentication Check */}
      {!user || !token ? (
        <View style={styles.authContainer}>
          <MaterialIcons name="lock" size={48} color="#999" />
          <Text style={styles.authTitle}>Sign In Required</Text>
          <Text style={styles.authMessage}>
            Please log in to view your reports and analytics
          </Text>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => navigation.navigate('Home')}
          >
            <Text style={styles.loginButtonText}>Go to Home</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* Report Type Selector */}
          <View style={styles.selectorContainer}>
            {Platform.OS === 'ios' ? (
              <SegmentedControlIOS
                values={['Market', 'My Properties', 'Tax']}
                selectedIndex={reportType === 'market' ? 0 : reportType === 'landlord' ? 1 : 2}
                onChange={(event) => {
                  const idx = event.nativeEvent.selectedSegmentIndex;
                  setReportType(idx === 0 ? 'market' : idx === 1 ? 'landlord' : 'tax');
                }}
                style={styles.segmentedControl}
              />
            ) : (
              <View style={styles.buttonGroup}>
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
                <TouchableOpacity
                  style={[
                    styles.reportButton,
                    reportType === 'tax' && styles.reportButtonActive,
                  ]}
                  onPress={() => setReportType('tax')}
                >
                  <Text
                    style={[
                      styles.reportButtonText,
                      reportType === 'tax' && styles.reportButtonTextActive,
                    ]}
                  >
                    Tax
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
      {/* Tax Report Property/Year Selector */}
      {reportType === 'tax' && (
        <View style={{ padding: 16, backgroundColor: '#fff' }}>
          <Text>Property ID:</Text>
          <TextInput
            value={taxPropertyId}
            onChangeText={setTaxPropertyId}
            placeholder="Enter Property ID"
            style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 8, marginBottom: 8 }}
            keyboardType="numeric"
          />
          <Text>Year:</Text>
          <TextInput
            value={String(taxYear)}
            onChangeText={v => setTaxYear(Number(v))}
            placeholder="Year"
            style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 8, marginBottom: 8 }}
            keyboardType="numeric"
          />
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
                    {range === 'month' ? '30 days' : range === 'quarter' ? '90 days' : '1 year'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Report Content */}
            {loading ? (
              <View style={styles.center}>
                <ActivityIndicator size="large" color="#4CAF50" />
              </View>
            ) : (
              <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                {reportType === 'market' ? renderMarketReport() : reportType === 'landlord' ? renderLandlordReport() : renderTaxReport()}
              </ScrollView>
            )}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  authContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  authTitle: {
    fontSize: 18,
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
    paddingVertical: 12,
    borderRadius: 6,
  },
  loginButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  header: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  selectorContainer: {
    backgroundColor: 'white',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  segmentedControl: {
    height: 32,
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  reportButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
  },
  reportButtonActive: {
    backgroundColor: '#4CAF50',
  },
  reportButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  reportButtonTextActive: {
    color: 'white',
  },
  dateSelector: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  dateButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  dateButtonActive: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  dateButtonText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#666',
  },
  dateButtonTextActive: {
    color: 'white',
  },
  content: {
    padding: 16,
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statBox: {
    width: '48%',
    backgroundColor: '#F1F8F4',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  analysisBox: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    paddingVertical: 12,
  },
  analysisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  analysisLabel: {
    fontSize: 13,
    color: '#666',
  },
  analysisValue: {
    fontSize: 14,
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
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },
  zoneSubtitle: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },
  zoneStats: {
    alignItems: 'flex-end',
  },
  occupancyBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 4,
  },
  occupancyText: {
    fontSize: 10,
    color: '#2E7D32',
    fontWeight: '600',
  },
  zonePrice: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  propertyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  propertyTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },
  propertyLocation: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },
  propertyMetrics: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  metricText: {
    fontSize: 10,
    color: '#666',
    marginLeft: 4,
  },
});

export default ReportsScreen;
