import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';

/**
 * PropertyLimitProgress Component
 * Displays property posting usage with progress bar and upgrade prompt
 * 
 * @param {number} current - Current number of properties posted
 * @param {number} max - Maximum allowed properties (-1 for unlimited)
 * @param {string} planName - Name of the current subscription plan
 * @param {string} userType - User type (landlord/tenant)
 * @param {function} onRefresh - Optional callback to refresh data
 */
const PropertyLimitProgress = ({ current = 0, max = 0, planName = 'No Plan', userType = 'landlord', onRefresh }) => {
    const navigation = useNavigation();
    
    // Tenant plans don't show property limits (they can't post properties)
    const isTenantPlan = userType === 'tenant' || planName?.toLowerCase().includes('tenant');
    
    // Don't render anything for tenant plans
    if (isTenantPlan) {
        return null;
    }
    
    // Handle unlimited plan (-1)
    const isUnlimited = max === -1;
    
    // Calculate percentage (capped at 100%)
    const percentage = isUnlimited ? 0 : Math.min((current / max) * 100, 100);
    
    // Check if user has reached the limit
    const isAtLimit = !isUnlimited && current >= max;
    
    // Determine warning level colors
    const getProgressColor = () => {
        if (isUnlimited) return '#34c759'; // Green for unlimited
        if (percentage >= 100) return '#ff3b30'; // Red at limit
        if (percentage >= 80) return '#ff9500'; // Orange near limit
        return '#34c759'; // Green with room
    };

    return (
        <View style={styles.container}>
            {/* Header Section */}
            <View style={styles.header}>
                <View style={styles.planBadge}>
                    <Icon name="workspace-premium" size={16} color="#007AFF" />
                    <Text style={styles.planName}>{planName}</Text>
                </View>
                
                <Text style={[styles.usage, isAtLimit && styles.usageWarning]}>
                    {isUnlimited 
                        ? `${current} properties (∞ Unlimited)` 
                        : `${current} / ${max} properties`}
                </Text>
            </View>
            
            {/* Progress Bar (only for limited plans) */}
            {!isUnlimited && (
                <View style={styles.progressSection}>
                    <View style={styles.progressBarContainer}>
                        <View style={styles.progressBarBackground}>
                            <View 
                                style={[
                                    styles.progressBarFill,
                                    { 
                                        width: `${percentage}%`,
                                        backgroundColor: getProgressColor()
                                    }
                                ]} 
                            />
                        </View>
                        <Text style={styles.percentageText}>
                            {percentage.toFixed(0)}%
                        </Text>
                    </View>
                    
                    {/* Remaining slots indicator */}
                    {!isAtLimit && (
                        <Text style={styles.remainingText}>
                            {max - current} slot{max - current !== 1 ? 's' : ''} remaining
                        </Text>
                    )}
                </View>
            )}
            
            {/* Upgrade prompt when at limit */}
            {isAtLimit && (
                <View style={styles.upgradeSection}>
                    <View style={styles.warningBox}>
                        <Icon name="info" size={20} color="#ff3b30" />
                        <Text style={styles.warningText}>
                            You've reached your property limit
                        </Text>
                    </View>
                    
                    <TouchableOpacity 
                        style={styles.upgradeButton}
                        onPress={() => navigation.navigate('SubscriptionPlans')}
                        activeOpacity={0.7}
                    >
                        <Icon name="arrow-upward" size={18} color="#fff" />
                        <Text style={styles.upgradeButtonText}>Upgrade Plan</Text>
                    </TouchableOpacity>
                </View>
            )}
            
            {/* Warning at 80% usage */}
            {!isUnlimited && !isAtLimit && percentage >= 80 && (
                <View style={styles.nearLimitWarning}>
                    <Icon name="warning" size={16} color="#ff9500" />
                    <Text style={styles.nearLimitText}>
                        Approaching limit - Consider upgrading soon
                    </Text>
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        marginVertical: 8,
        marginHorizontal: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    planBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#E3F2FD',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 6,
    },
    planName: {
        fontSize: 14,
        fontWeight: '600',
        color: '#007AFF',
        marginLeft: 6,
    },
    usage: {
        fontSize: 14,
        fontWeight: '600',
        color: '#333',
    },
    usageWarning: {
        color: '#ff3b30',
    },
    progressSection: {
        marginTop: 8,
    },
    progressBarContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    progressBarBackground: {
        flex: 1,
        height: 8,
        backgroundColor: '#E0E0E0',
        borderRadius: 4,
        overflow: 'hidden',
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 4,
        transition: 'width 0.3s ease',
    },
    percentageText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#666',
        minWidth: 40,
        textAlign: 'right',
    },
    remainingText: {
        fontSize: 12,
        color: '#666',
        marginTop: 6,
    },
    upgradeSection: {
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
    },
    warningBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff3cd',
        padding: 10,
        borderRadius: 8,
        marginBottom: 10,
    },
    warningText: {
        fontSize: 13,
        color: '#856404',
        marginLeft: 8,
        flex: 1,
    },
    upgradeButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#007AFF',
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 8,
        gap: 8,
    },
    upgradeButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
    nearLimitWarning: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff3cd',
        padding: 8,
        borderRadius: 6,
        marginTop: 10,
    },
    nearLimitText: {
        fontSize: 12,
        color: '#856404',
        marginLeft: 6,
        flex: 1,
    },
});

export default PropertyLimitProgress;
