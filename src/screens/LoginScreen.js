import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuthStore } from '../store';
import { authService, subscriptionService, notificationService } from '../services';
import { navigate, isReadyRef } from '../navigation/NavigationService';
import { parseApiError } from '../utils/errorHandler';

const LoginScreen = ({ navigation, onLoginSuccess }) => {
  const [loginType, setLoginType] = useState('email'); // 'email' or 'phone'
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [rememberMe, setRememberMe] = useState(false); // DEV: Always require re-auth

  const setUser = useAuthStore((state) => state.setUser);
  const setToken = useAuthStore((state) => state.setToken);

  const ensureNavigate = (name, params) => {
    try {
      // First try using the navigation prop if available
      if (navigation && typeof navigation.navigate === 'function') {
        navigation.navigate(name, params);
        return;
      }
      
      // Fallback to NavigationService
      if (isReadyRef.current) {
        const result = navigate(name, params);
        if (result) return; // Success
      }

      // If still not ready, retry with intervals
      let attempts = 0;
      const maxAttempts = 12;
      const interval = setInterval(() => {
        attempts += 1;
        if (navigation && typeof navigation.navigate === 'function') {
          clearInterval(interval);
          navigation.navigate(name, params);
        } else if (isReadyRef.current) {
          const result = navigate(name, params);
          if (result) {
            clearInterval(interval);
          }
        }
        
        if (attempts >= maxAttempts) {
          clearInterval(interval);
          console.warn('Navigation timeout - could not navigate to:', name);
        }
      }, 250);
    } catch (e) {
      console.warn('ensureNavigate failed', e?.message || e);
    }
  };

  const handleLogin = async () => {
    try {
      setError(null);

      // Validation
      if (!emailOrPhone.trim() || !password.trim()) {
        setError('Please fill in all fields');
        return;
      }

      setLoading(true);

      const credentials =
        loginType === 'email'
          ? { email: emailOrPhone, password }
          : { phone: emailOrPhone, password };

      const response = await authService.login(credentials, false); // DEV: Always require re-auth

      // Store token in memory only (not persisted)
      if (response.token) {
        await setToken(response.token, false); // Never persist
        console.log('🔓 DEV MODE: Token stored in memory only (not persisted)');
      }

      // Store user data
      if (response.user) {
        setUser(response.user);
        console.debug('LoginScreen: setUser called', response.user?.id ? `id=${response.user.id}` : response.user);
      }

      // Prefetch notifications in background for faster loading
      notificationService.prefetchNotifications().catch(() => {});

      // After login, first navigate to Home immediately, then check subscription

      // Navigate to Home first (login -> Home)
      ensureNavigate('Main', { screen: 'Home', params: { screen: 'HomeBase' } });

      // Then check subscription status and redirect to PlanSelection if unsubscribed
      try {
        const status = await subscriptionService.checkStatus();
        const hasActive = status?.has_active_subscription || (response?.user?.subscription && response.user.subscription.status === 'active');
        // Notify parent of login success with accurate subscription status
        if (typeof onLoginSuccess === 'function') {
          try { onLoginSuccess(response.token, !!hasActive); } catch (e) { /* ignore */ }
        }
        if (!hasActive) {
          ensureNavigate('PlanSelection');
        }
      } catch (e) {
        if (typeof onLoginSuccess === 'function') {
          try { onLoginSuccess(response.token, false); } catch (er) { /* ignore */ }
        }
        // If check fails, conservatively send user to PlanSelection
          ensureNavigate('PlanSelection');
      }

    } catch (err) {
      const errorMessage = parseApiError(err);
      setError(errorMessage);
      Alert.alert('Login Failed', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <MaterialIcons name="home" size={48} color="#4CAF50" />
          <Text style={styles.title}>Rent Management</Text>
          <Text style={styles.subtitle}>Sign In to Your Account</Text>
        </View>

        {/* Error Message */}
        {error && (
          <View style={styles.errorBox}>
            <MaterialIcons name="error" size={20} color="#d32f2f" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Login Type Switcher */}
        <View style={styles.typeSelector}>
          <TouchableOpacity
            style={[
              styles.typeButton,
              loginType === 'email' && styles.typeButtonActive,
            ]}
            onPress={() => {
              setLoginType('email');
              setError(null);
            }}
          >
            <MaterialIcons
              name="email"
              size={20}
              color={loginType === 'email' ? '#4CAF50' : '#999'}
            />
            <Text
              style={[
                styles.typeButtonText,
                loginType === 'email' && styles.typeButtonTextActive,
              ]}
            >
              Email
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeButton,
              loginType === 'phone' && styles.typeButtonActive,
            ]}
            onPress={() => {
              setLoginType('phone');
              setError(null);
            }}
          >
            <MaterialIcons
              name="phone"
              size={20}
              color={loginType === 'phone' ? '#4CAF50' : '#999'}
            />
            <Text
              style={[
                styles.typeButtonText,
                loginType === 'phone' && styles.typeButtonTextActive,
              ]}
            >
              Phone
            </Text>
          </TouchableOpacity>
        </View>

        {/* Email/Phone Input */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            {loginType === 'email' ? 'Email Address' : 'Phone Number'}
          </Text>
          <View style={styles.inputWrapper}>
            <MaterialIcons
              name={loginType === 'email' ? 'email' : 'phone'}
              size={20}
              color="#999"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder={
                loginType === 'email'
                  ? 'your@email.com'
                  : '+220 XXXX XXXX'
              }
              value={emailOrPhone}
              onChangeText={setEmailOrPhone}
              keyboardType={loginType === 'email' ? 'email-address' : 'phone-pad'}
              autoCapitalize="none"
              editable={!loading}
              placeholderTextColor="#ccc"
            />
          </View>
        </View>

        {/* Password Input */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.inputWrapper}>
            <MaterialIcons
              name="lock"
              size={20}
              color="#999"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="Enter your password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              editable={!loading}
              placeholderTextColor="#ccc"
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              disabled={loading}
            >
              <MaterialIcons
                name={showPassword ? 'visibility' : 'visibility-off'}
                size={20}
                color="#999"
                style={styles.inputIcon}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Forgot Password Link */}
        <TouchableOpacity disabled={loading} onPress={() => navigation.navigate('ForgotPassword')}>
          <Text style={styles.forgotPassword}>Forgot Password?</Text>
        </TouchableOpacity>

        {/* Login Button */}
        <TouchableOpacity
          style={[styles.loginButton, loading && styles.loginButtonDisabled]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <>
              <MaterialIcons name="login" size={20} color="white" />
              <Text style={styles.loginButtonText}>Sign In</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Remember Me - Disabled for development */}
        {false && (
          <TouchableOpacity
            style={styles.rememberRow}
            onPress={() => setRememberMe((prev) => !prev)}
            disabled={loading}
          >
            <MaterialIcons
              name={rememberMe ? 'check-box' : 'check-box-outline-blank'}
              size={20}
              color={rememberMe ? '#4CAF50' : '#999'}
            />
            <Text style={styles.rememberText}>Remember me on this device</Text>
          </TouchableOpacity>
        )}

        {/* Dev Notice */}
        <View style={styles.devNotice}>
          <MaterialIcons name="info" size={16} color="#FF9800" />
          <Text style={styles.devNoticeText}>DEV MODE: Auth required on every login</Text>
        </View>

        {/* Sign Up Link */}
        <View style={styles.signUpContainer}>
          <Text style={styles.signUpText}>Don't have an account? </Text>
          <TouchableOpacity
            onPress={() => ensureNavigate('Register')}
            disabled={loading}
          >
            <Text style={styles.signUpLink}>Sign Up</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingVertical: 40,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#333',
    marginTop: 12,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  errorBox: {
    backgroundColor: '#ffebee',
    borderLeftWidth: 4,
    borderLeftColor: '#d32f2f',
    padding: 12,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  errorText: {
    color: '#d32f2f',
    marginLeft: 10,
    flex: 1,
    fontSize: 13,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: 'white',
    gap: 8,
  },
  typeButtonActive: {
    borderColor: '#4CAF50',
    backgroundColor: '#e8f5e9',
  },
  typeButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  typeButtonTextActive: {
    color: '#4CAF50',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  forgotPassword: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '600',
    marginBottom: 20,
    textAlign: 'right',
  },
  loginButton: {
    backgroundColor: '#4CAF50',
    height: 48,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  loginButtonDisabled: {
    backgroundColor: '#a5d6a7',
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  rememberText: {
    color: '#555',
    fontSize: 13,
    fontWeight: '500',
  },
  devNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    padding: 10,
    backgroundColor: '#FFF3E0',
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#FF9800',
  },
  devNoticeText: {
    color: '#E65100',
    fontSize: 12,
    fontWeight: '600',
  },
  loginButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
  },
  signUpContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  signUpText: {
    fontSize: 13,
    color: '#666',
  },
  signUpLink: {
    fontSize: 13,
    color: '#4CAF50',
    fontWeight: '700',
  },
});

export default LoginScreen;
