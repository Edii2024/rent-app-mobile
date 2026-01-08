import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

export const useAuthStore = create((set) => ({
  user: null,
  token: null,
  isLoading: false,
  error: null,
  subscription: null,

  setUser: (user) => set({ user }),
  setToken: async (token, persist = true) => {
    // Optionally persist token; useful for remember-me toggle
    if (token && persist) {
      await SecureStore.setItemAsync('auth_token', token);
    } else {
      await SecureStore.deleteItemAsync('auth_token');
    }
    set({ token });
  },
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  setSubscription: (subscription) => set({ subscription }),
  logout: async () => {
    await SecureStore.deleteItemAsync('auth_token');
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
