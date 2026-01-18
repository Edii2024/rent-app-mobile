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
import { authService } from '../services';
import { parseApiError } from '../utils/errorHandler';

const RegisterScreen = ({ navigation }) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [role, setRole] = useState('tenant');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const setUser = useAuthStore((state) => state.setUser);
  const setToken = useAuthStore((state) => state.setToken);

  const handleRegister = async () => {
    try {
      setError(null);

      // Validation
      if (!fullName.trim() || !email.trim() || !phone.trim() || !password.trim()) {
        setError('Please fill in all fields');
        return;
      }

      // Name validation (only letters and spaces)
      const nameRegex = /^[a-zA-Z\s]+$/;
      if (!nameRegex.test(fullName)) {
        setError('Name should only contain letters and spaces');
        return;
      }

      // Email validation
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(email)) {
        setError('Please enter a valid email address');
        return;
      }

      // Phone validation (only numbers, +, -, spaces, parentheses)
      const phoneRegex = /^[0-9+\-\s()]+$/;
      if (!phoneRegex.test(phone)) {
        setError('Phone number contains invalid characters');
        return;
      }

      if (password !== confirmPassword) {
        setError('Passwords do not match');
        return;
      }

      // Enhanced password validation
      if (password.length < 8) {
        setError('Password must be at least 8 characters');
        return;
      }

      // Check for lowercase, uppercase, and digit
      const hasLowercase = /[a-z]/.test(password);
      const hasUppercase = /[A-Z]/.test(password);
      const hasDigit = /\d/.test(password);

      if (!hasLowercase || !hasUppercase || !hasDigit) {
        setError('Password must contain at least one lowercase letter, one uppercase letter, and one digit');
        return;
      }

      if (!termsAccepted) {
        setError('Please accept terms and conditions');
        return;
      }

      setLoading(true);

      // Backend expects `name` and `role` fields
      const userData = {
        name: fullName.trim(),
        role,
        email: email.toLowerCase().trim(),
        phone: phone.trim(),
        password,
        password_confirmation: confirmPassword,
      };
      
      console.log('Attempting registration with:', {
        ...userData,
        password: '***',
        password_confirmation: '***'
      });
      
      const response = await authService.register(userData);
      
      console.log('Registration response received:', {
        hasToken: !!response?.token,
        hasUser: !!response?.user,
        success: response?.success,
        message: response?.message
      });

      // Store token (await to ensure it's saved to SecureStore)
      if (response.token) {
        await setToken(response.token);
        console.log('Token stored successfully');
      }

      // Store user data
      if (response.user) {
        setUser(response.user);
        console.log('User data stored successfully');
      }

      // Success message
      Alert.alert(
        'Registration Successful',
        'Welcome! Your account has been created.',
        [
          {
            text: 'OK',
            // Don't navigate - RootNavigator will auto-switch to Main
          }
        ]
      );
    } catch (err) {
      console.error('Registration error:', {
        message: err.message,
        response: err.response?.data,
        status: err.response?.status,
      });
      const errorMessage = parseApiError(err);
      setError(errorMessage);
      // Only show alert if it's not a duplicate email (user can see the error message)
      if (!errorMessage.toLowerCase().includes('already been taken')) {
        Alert.alert('Registration Failed', errorMessage);
      }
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
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Login');
              }
            }}
            disabled={loading}
          >
            <MaterialIcons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <MaterialIcons name="person-add" size={48} color="#4CAF50" />
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Join our rental community</Text>
        </View>

        {/* Error Message */}
        {error && (
          <View style={styles.errorBox}>
            <MaterialIcons name="error" size={20} color="#d32f2f" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Full Name */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Full Name</Text>
          <View style={styles.inputWrapper}>
            <MaterialIcons
              name="person"
              size={20}
              color="#999"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="Your full name"
              value={fullName}
              onChangeText={setFullName}
              editable={!loading}
              placeholderTextColor="#ccc"
            />
          </View>
        </View>

        {/* Email */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Email Address</Text>
          <View style={styles.inputWrapper}>
            <MaterialIcons
              name="email"
              size={20}
              color="#999"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="your@email.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!loading}
              placeholderTextColor="#ccc"
            />
          </View>
        </View>

        {/* Phone */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Phone Number</Text>
          <View style={styles.inputWrapper}>
            <MaterialIcons
              name="phone"
              size={20}
              color="#999"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="+220 XXXX XXXX"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoCapitalize="none"
              editable={!loading}
              placeholderTextColor="#ccc"
            />
          </View>
        </View>

        {/* Role Selector */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Account Type</Text>
          <View style={styles.roleRow}>
            <TouchableOpacity
              style={[styles.roleButton, role === 'tenant' && styles.roleButtonActive]}
              onPress={() => setRole('tenant')}
              disabled={loading}
            >
              <MaterialIcons
                name="home"
                size={18}
                color={role === 'tenant' ? '#4CAF50' : '#777'}
              />
              <Text style={[styles.roleText, role === 'tenant' && styles.roleTextActive]}>Tenant</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.roleButton, role === 'landlord' && styles.roleButtonActive]}
              onPress={() => setRole('landlord')}
              disabled={loading}
            >
              <MaterialIcons
                name="apartment"
                size={18}
                color={role === 'landlord' ? '#4CAF50' : '#777'}
              />
              <Text style={[styles.roleText, role === 'landlord' && styles.roleTextActive]}>Landlord</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Password */}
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
              placeholder="At least 8 characters"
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

        {/* Confirm Password */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Confirm Password</Text>
          <View style={styles.inputWrapper}>
            <MaterialIcons
              name="lock"
              size={20}
              color="#999"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="Re-enter password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              editable={!loading}
              placeholderTextColor="#ccc"
            />
            <TouchableOpacity
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              disabled={loading}
            >
              <MaterialIcons
                name={showConfirmPassword ? 'visibility' : 'visibility-off'}
                size={20}
                color="#999"
                style={styles.inputIcon}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Terms & Conditions */}
        <View style={styles.termsContainer}>
          <TouchableOpacity
            style={styles.checkbox}
            onPress={() => setTermsAccepted(!termsAccepted)}
            disabled={loading}
          >
            <MaterialIcons
              name={termsAccepted ? 'check-box' : 'check-box-outline-blank'}
              size={24}
              color={termsAccepted ? '#4CAF50' : '#999'}
            />
          </TouchableOpacity>
          <View style={styles.termsText}>
            <Text style={styles.termsLabel}>I agree to the </Text>
            <TouchableOpacity disabled={loading}>
              <Text style={styles.termsLink}>Terms & Conditions</Text>
            </TouchableOpacity>
            <Text style={styles.termsLabel}> and </Text>
            <TouchableOpacity disabled={loading}>
              <Text style={styles.termsLink}>Privacy Policy</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Register Button */}
        <TouchableOpacity
          style={[styles.registerButton, loading && styles.registerButtonDisabled]}
          onPress={handleRegister}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <>
              <MaterialIcons name="person-add" size={20} color="white" />
              <Text style={styles.registerButtonText}>Create Account</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Sign In Link */}
        <View style={styles.signInContainer}>
          <Text style={styles.signInText}>Already have an account? </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Login')}
            disabled={loading}
          >
            <Text style={styles.signInLink}>Sign In</Text>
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
    paddingVertical: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
    paddingTop: 10,
  },
  backButton: {
    alignSelf: 'flex-start',
    marginBottom: 16,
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
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 20,
    gap: 10,
  },
  checkbox: {
    paddingTop: 4,
  },
  termsText: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  termsLabel: {
    fontSize: 12,
    color: '#666',
    lineHeight: 18,
  },
  termsLink: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '600',
  },
  registerButton: {
    backgroundColor: '#4CAF50',
    height: 48,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  registerButtonDisabled: {
    backgroundColor: '#a5d6a7',
  },
  registerButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
  },
  roleRow: {
    flexDirection: 'row',
    gap: 12,
  },
  roleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: 'white',
    gap: 8,
  },
  roleButtonActive: {
    borderColor: '#4CAF50',
    backgroundColor: '#E8F5E9',
  },
  roleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  roleTextActive: {
    color: '#2E7D32',
  },
  signInContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
  },
  signInText: {
    fontSize: 13,
    color: '#666',
  },
  signInLink: {
    fontSize: 13,
    color: '#4CAF50',
    fontWeight: '700',
  },
});

export default RegisterScreen;
