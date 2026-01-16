const axios = require('axios');

const API_BASE_URL = 'http://10.40.1.47:8000/api';

async function testRegister() {
  try {
    console.log('Testing registration endpoint...');
    console.log('API URL:', `${API_BASE_URL}/auth/register`);
    
    const userData = {
      name: 'Test User',
      email: `testuser${Date.now()}@example.com`,
      password: 'password123',
      password_confirmation: 'password123',
      phone: '+2201234567',
      role: 'tenant'
    };
    
    console.log('Sending data:', userData);
    
    const response = await axios.post(`${API_BASE_URL}/auth/register`, userData, {
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });
    
    console.log('✅ SUCCESS:', response.data);
  } catch (error) {
    console.error('❌ ERROR:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
      console.error('Headers:', error.response.headers);
    } else if (error.request) {
      console.error('No response received');
      console.error('Request:', error.request);
    }
  }
}

async function testForgotPassword() {
  try {
    console.log('\nTesting forgot password endpoint...');
    console.log('API URL:', `${API_BASE_URL}/auth/forgot-password`);
    
    const response = await axios.post(`${API_BASE_URL}/auth/forgot-password`, {
      email: 'test@example.com'
    }, {
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });
    
    console.log('✅ SUCCESS:', response.data);
  } catch (error) {
    console.error('❌ ERROR:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
    }
  }
}

console.log('Starting API tests...\n');
testRegister().then(() => testForgotPassword());
