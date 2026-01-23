import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';

/**
 * UpgradePromptModal Component
 * Modal displayed when user reaches their property posting limit
 * Encourages upgrade with clear benefits
 * 
 * @param {boolean} visible - Controls modal visibility
 * @param {function} onClose - Callback when modal is closed
 * @param {object} currentPlan - Current subscription plan details
 * @param {number} currentCount - Current number of properties
 * @param {number} maxAllowed - Maximum allowed properties
 */
const UpgradePromptModal = ({ 
    visible, 
    onClose, 
    currentPlan = {}, 
    currentCount = 0, 
    maxAllowed = 0 
}) => {
    const navigation = useNavigation();

    const handleUpgrade = () => {
        onClose();
        // Navigate to subscription plans with context
        navigation.navigate('SubscriptionPlans', {
            from: 'limit_reached',
            currentPlan: currentPlan.name,
            currentCount: currentCount,
        });
    };

    // Upgrade benefits based on current plan
    const getUpgradeBenefits = () => {
        if (maxAllowed === 3) {
            return [
                { icon: 'home-work', text: 'Post up to 10 properties' },
                { icon: 'trending-up', text: 'Reach more tenants' },
                { icon: 'priority-high', text: 'Priority support' },
                { icon: 'insights', text: 'Advanced analytics' },
            ];
        } else if (maxAllowed === 10) {
            return [
                { icon: 'all-inclusive', text: 'Unlimited property listings' },
                { icon: 'star', text: 'Featured property slots' },
                { icon: 'support-agent', text: 'Dedicated account manager' },
                { icon: 'analytics', text: 'Detailed market insights' },
            ];
        }
        // Default benefits
        return [
            { icon: 'workspace-premium', text: 'Higher property limits' },
            { icon: 'trending-up', text: 'Grow your business' },
            { icon: 'support', text: 'Better support' },
        ];
    };

    const benefits = getUpgradeBenefits();

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    {/* Close button */}
                    <TouchableOpacity 
                        style={styles.closeButton}
                        onPress={onClose}
                    >
                        <Icon name="close" size={24} color="#666" />
                    </TouchableOpacity>

                    {/* Icon and Title */}
                    <View style={styles.iconContainer}>
                        <View style={styles.iconCircle}>
                            <Icon name="lock" size={48} color="#ff3b30" />
                        </View>
                    </View>
                    
                    <Text style={styles.modalTitle}>Property Limit Reached</Text>
                    
                    {/* Current status */}
                    <View style={styles.statusBox}>
                        <Text style={styles.statusText}>
                            You've used <Text style={styles.statusBold}>{currentCount} of {maxAllowed}</Text> properties
                        </Text>
                        {currentPlan.name && (
                            <Text style={styles.planText}>
                                Current Plan: <Text style={styles.planBold}>{currentPlan.name}</Text>
                            </Text>
                        )}
                    </View>
                    
                    {/* Message */}
                    <Text style={styles.modalMessage}>
                        Upgrade your plan to list more properties and grow your business!
                    </Text>
                    
                    {/* Benefits section */}
                    <View style={styles.benefitsContainer}>
                        <Text style={styles.benefitsTitle}>With an upgrade, you'll get:</Text>
                        <ScrollView style={styles.benefitsList}>
                            {benefits.map((benefit, index) => (
                                <View key={index} style={styles.benefitItem}>
                                    <Icon name={benefit.icon} size={20} color="#34c759" />
                                    <Text style={styles.benefitText}>{benefit.text}</Text>
                                </View>
                            ))}
                        </ScrollView>
                    </View>
                    
                    {/* Action buttons */}
                    <TouchableOpacity
                        style={styles.upgradeButton}
                        onPress={handleUpgrade}
                        activeOpacity={0.8}
                    >
                        <Icon name="arrow-upward" size={20} color="#fff" />
                        <Text style={styles.upgradeButtonText}>View Upgrade Options</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                        style={styles.cancelButton}
                        onPress={onClose}
                        activeOpacity={0.7}
                    >
                        <Text style={styles.cancelButtonText}>Maybe Later</Text>
                    </TouchableOpacity>
                    
                    {/* Footer hint */}
                    <Text style={styles.footerHint}>
                        💡 Tip: Delete unused properties to free up slots
                    </Text>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingHorizontal: 24,
        paddingTop: 20,
        paddingBottom: 40,
        maxHeight: '85%',
    },
    closeButton: {
        position: 'absolute',
        top: 16,
        right: 16,
        zIndex: 10,
        padding: 8,
    },
    iconContainer: {
        alignItems: 'center',
        marginBottom: 16,
    },
    iconCircle: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: '#ffebee',
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: '700',
        color: '#1a1a1a',
        textAlign: 'center',
        marginBottom: 16,
    },
    statusBox: {
        backgroundColor: '#f8f9fa',
        padding: 16,
        borderRadius: 12,
        marginBottom: 16,
        borderLeftWidth: 4,
        borderLeftColor: '#ff3b30',
    },
    statusText: {
        fontSize: 15,
        color: '#495057',
        textAlign: 'center',
        marginBottom: 6,
    },
    statusBold: {
        fontWeight: '700',
        color: '#ff3b30',
    },
    planText: {
        fontSize: 13,
        color: '#6c757d',
        textAlign: 'center',
    },
    planBold: {
        fontWeight: '600',
        color: '#007AFF',
    },
    modalMessage: {
        fontSize: 16,
        color: '#495057',
        textAlign: 'center',
        marginBottom: 24,
        lineHeight: 22,
    },
    benefitsContainer: {
        marginBottom: 24,
    },
    benefitsTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1a1a1a',
        marginBottom: 12,
    },
    benefitsList: {
        maxHeight: 160,
    },
    benefitItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 12,
        backgroundColor: '#f8fffe',
        borderRadius: 8,
        marginBottom: 8,
    },
    benefitText: {
        fontSize: 14,
        color: '#1a1a1a',
        marginLeft: 12,
        flex: 1,
    },
    upgradeButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#007AFF',
        paddingVertical: 16,
        paddingHorizontal: 24,
        borderRadius: 12,
        marginBottom: 12,
        gap: 8,
        shadowColor: '#007AFF',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 5,
    },
    upgradeButtonText: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '700',
    },
    cancelButton: {
        paddingVertical: 14,
        paddingHorizontal: 24,
        borderRadius: 12,
        alignItems: 'center',
        backgroundColor: '#f8f9fa',
    },
    cancelButtonText: {
        color: '#6c757d',
        fontSize: 16,
        fontWeight: '600',
    },
    footerHint: {
        fontSize: 13,
        color: '#6c757d',
        textAlign: 'center',
        marginTop: 16,
        fontStyle: 'italic',
    },
});

export default UpgradePromptModal;
