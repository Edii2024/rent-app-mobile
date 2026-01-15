import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

export const useAuthStore = create((set) => ({
  user: null,
  token: null,
  isLoading: false,
  error: null,
  subscription: null,

  setUser: async (user, persist = true) => {
    set({ user });
    if (persist && user) {
      try {
        await SecureStore.setItemAsync('user_data', JSON.stringify(user));
        console.debug('useAuthStore.setUser: user_data saved to SecureStore');
      } catch (e) {
        console.warn('useAuthStore.setUser: failed to save user_data', e?.message || e);
      }
    }
  },
  setToken: async (token, persist = true) => {
    // Update in-memory state first
    set({ token });
    
    // Handle persistence
    if (token && persist) {
      try {
        await SecureStore.setItemAsync('auth_token', token);
        console.debug('useAuthStore.setToken: auth_token saved to SecureStore');
      } catch (e) {
        console.warn('useAuthStore.setToken: failed to save auth_token', e?.message || e);
      }
    } else if (!token) {
      // Only delete if token is null/undefined
      try {
        await SecureStore.deleteItemAsync('auth_token');
        console.debug('useAuthStore.setToken: auth_token removed from SecureStore');
      } catch (e) {
        console.warn('useAuthStore.setToken: failed to delete auth_token', e?.message || e);
      }
    }
    // If token exists but persist=false, keep it in memory only (don't delete from SecureStore)
  },
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  setSubscription: async (subscription, persist = true) => {
    set({ subscription });
    if (persist && subscription) {
      try {
        await SecureStore.setItemAsync('subscription_data', JSON.stringify(subscription));
        console.debug('useAuthStore.setSubscription: subscription_data saved to SecureStore');
      } catch (e) {
        console.warn('useAuthStore.setSubscription: failed to save subscription_data', e?.message || e);
      }
    }
  },
  logout: async () => {
    await SecureStore.deleteItemAsync('auth_token');
    try { await SecureStore.deleteItemAsync('user_data'); } catch (e) {}
    try { await SecureStore.deleteItemAsync('subscription_data'); } catch (e) {}
    set({ user: null, token: null, subscription: null });
  },
}));

export const usePropertyStore = create((set) => ({
  properties: [],
  selectedProperty: null,
  filters: {
    region: '',
    zoneType: '',
    minPrice: '',
    maxPrice: '',
    bedrooms: '',
    propertyType: '',
    furnishing: '',
    amenities: [],
    sortBy: 'newest',
  },
  isLoading: false,

  setProperties: (properties) => set({ properties }),
  setSelectedProperty: (property) => set({ selectedProperty: property }),
  setFilters: (filters) => set({ filters }),
  updateFilter: (key, value) => set((state) => ({
    filters: { ...state.filters, [key]: value },
  })),
  clearFilters: () => set({
    filters: {
      region: '',
      zoneType: '',
      minPrice: '',
      maxPrice: '',
      bedrooms: '',
      propertyType: '',
      furnishing: '',
      amenities: [],
      sortBy: 'newest',
    },
  }),
  setLoading: (isLoading) => set({ isLoading }),
}));

export const useFavoritesStore = create((set) => ({
  favorites: [],
  addFavorite: (propertyId) => set((state) => ({
    favorites: Array.from(new Set([...state.favorites, propertyId])),
  })),
  removeFavorite: (propertyId) => set((state) => ({
    favorites: state.favorites.filter((id) => id !== propertyId),
  })),
  isFavorite: (propertyId) => (state) =>
    state.favorites.includes(propertyId),
  clearFavorites: () => set({ favorites: [] }),
}));

export const useNotificationStore = create((set) => ({
  notifications: [],
  addNotification: (notification) => set((state) => ({
    notifications: [...state.notifications, notification],
  })),
  removeNotification: (id) => set((state) => ({
    notifications: state.notifications.filter((n) => n.id !== id),
  })),
  clearNotifications: () => set({ notifications: [] }),
}));

// Plan and Posting Store
export const usePlanStore = create((set) => ({
  planLimits: {
    max_listings: 0,
    current_listings: 0,
    can_post: false,
    area_coverage: 'urban', // 'rural', 'urban', 'outskirts'
    featured_slots: 0,
    current_featured: 0,
  },
  isLoading: false,
  error: null,

  setPlanLimits: (limits) => set({ planLimits: limits }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  
  // Check if user can post another property
  canPostProperty: (state) => state.planLimits.can_post && state.planLimits.current_listings < state.planLimits.max_listings,
  
  // Check if property can be featured
  canFeatureProperty: (state) => state.planLimits.current_featured < state.planLimits.featured_slots,
  
  // Get remaining listing slots
  getRemainingSlots: (state) => state.planLimits.max_listings - state.planLimits.current_listings,
}));;
