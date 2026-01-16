import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../config';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await SecureStore.getItemAsync('auth_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Error getting auth token:', error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

/**
 * Submit or update a rating for a property
 * @param {number} propertyId - The property ID
 * @param {number} rating - Rating value (1-5)
 * @param {string} review - Optional review text
 * @returns {Promise<object>} - API response
 */
export const submitRating = async (propertyId, rating, review = null) => {
  try {
    const response = await api.post(`/properties/${propertyId}/ratings`, {
      rating,
      review,
    });
    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error('Submit rating error:', error.response?.data || error);
    return {
      success: false,
      error: error.response?.data?.message || 'Failed to submit rating',
    };
  }
};

/**
 * Get ratings for a property
 * @param {number} propertyId - The property ID
 * @param {number} page - Page number for pagination
 * @param {number} perPage - Items per page
 * @returns {Promise<object>} - API response with ratings
 */
export const getPropertyRatings = async (propertyId, page = 1, perPage = 10) => {
  try {
    const response = await api.get(`/properties/${propertyId}/ratings`, {
      params: { page, per_page: perPage },
    });
    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error('Get ratings error:', error.response?.data || error);
    return {
      success: false,
      error: error.response?.data?.message || 'Failed to fetch ratings',
      data: { ratings: [], meta: { average_rating: 0, total_ratings: 0 } },
    };
  }
};

/**
 * Get user's rating for a property
 * @param {number} propertyId - The property ID
 * @returns {Promise<object>} - API response with user's rating
 */
export const getMyRating = async (propertyId) => {
  try {
    const response = await api.get(`/properties/${propertyId}/ratings/my-rating`);
    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    // 404 means user hasn't rated yet - this is not an error
    if (error.response?.status === 404) {
      return {
        success: true,
        data: null,
      };
    }
    console.error('Get my rating error:', error.response?.data || error);
    return {
      success: false,
      error: error.response?.data?.message || 'Failed to fetch your rating',
      data: null,
    };
  }
};

/**
 * Delete user's rating for a property
 * @param {number} propertyId - The property ID
 * @returns {Promise<object>} - API response
 */
export const deleteRating = async (propertyId) => {
  try {
    const response = await api.delete(`/properties/${propertyId}/ratings`);
    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error('Delete rating error:', error.response?.data || error);
    return {
      success: false,
      error: error.response?.data?.message || 'Failed to delete rating',
    };
  }
};

/**
 * Get all ratings submitted by the current user
 * @returns {Promise<object>} - API response with user's ratings
 */
export const getMyRatings = async () => {
  try {
    const response = await api.get('/ratings/my-ratings');
    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error('Get my ratings error:', error.response?.data || error);
    return {
      success: false,
      error: error.response?.data?.message || 'Failed to fetch your ratings',
      data: { ratings: [] },
    };
  }
};

export default {
  submitRating,
  getPropertyRatings,
  getMyRating,
  deleteRating,
  getMyRatings,
};
