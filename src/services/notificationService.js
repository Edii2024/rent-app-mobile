import api from './api';

// In-memory cache for notifications
let notificationCache = {
  data: null,
  unreadCount: 0,
  timestamp: 0,
};

const CACHE_TTL = 30000; // 30 seconds cache

export const notificationService = {
  /**
   * Get all notifications with caching
   */
  getNotifications: async (page = 1, unreadOnly = false, useCache = true) => {
    try {
      // Check cache for first page, all notifications
      const now = Date.now();
      if (
        useCache &&
        page === 1 &&
        !unreadOnly &&
        notificationCache.data &&
        now - notificationCache.timestamp < CACHE_TTL
      ) {
        console.log('📦 Using cached notifications');
        return notificationCache.data;
      }

      const response = await api.get('/notifications', {
        params: {
          page,
          per_page: 20,
          unread_only: unreadOnly ? 1 : 0,
        },
      });

      // Cache the response for first page
      if (page === 1 && !unreadOnly) {
        notificationCache.data = response.data;
        notificationCache.unreadCount = response.data.meta?.unread_count || 0;
        notificationCache.timestamp = now;
      }

      return response.data;
    } catch (error) {
      console.error('notificationService.getNotifications error:', error);
      throw error;
    }
  },

  /**
   * Get unread notification count (with caching)
   */
  getUnreadCount: async (useCache = true) => {
    try {
      const now = Date.now();
      
      // Return cached count if available and fresh
      if (
        useCache &&
        notificationCache.unreadCount !== undefined &&
        now - notificationCache.timestamp < CACHE_TTL
      ) {
        console.log('📦 Using cached unread count');
        return notificationCache.unreadCount;
      }

      const response = await api.get('/notifications/unread-count');
      const count = response.data.unread_count || 0;
      
      // Update cache
      notificationCache.unreadCount = count;
      notificationCache.timestamp = now;
      
      return count;
    } catch (error) {
      console.error('notificationService.getUnreadCount error:', error);
      return notificationCache.unreadCount || 0; // Return cached on error
    }
  },

  /**
   * Prefetch notifications in background
   */
  prefetchNotifications: async () => {
    try {
      console.log('🔄 Prefetching notifications...');
      await notificationService.getNotifications(1, false, false);
    } catch (error) {
      console.error('Failed to prefetch notifications:', error);
    }
  },

  /**
   * Invalidate cache (call after mark as read, delete, etc.)
   */
  invalidateCache: () => {
    console.log('🗑️ Invalidating notification cache');
    notificationCache = {
      data: null,
      unreadCount: 0,
      timestamp: 0,
    };
  },

  /**
   * Mark notification as read
   */
  markAsRead: async (notificationId) => {
    try {
      const response = await api.post(`/notifications/${notificationId}/read`);
      return response.data;
    } catch (error) {
      console.error('notificationService.markAsRead error:', error);
      throw error;
    }
  },

  /**
   * Mark all notifications as read
   */
  markAllAsRead: async () => {
    try {
      const response = await api.post('/notifications/mark-all-read');
      return response.data;
    } catch (error) {
      console.error('notificationService.markAllAsRead error:', error);
      throw error;
    }
  },

  /**
   * Delete a notification
   */
  deleteNotification: async (notificationId) => {
    try {
      const response = await api.delete(`/notifications/${notificationId}`);
      return response.data;
    } catch (error) {
      console.error('notificationService.deleteNotification error:', error);
      throw error;
    }
  },

  /**
   * Clear all read notifications
   */
  clearReadNotifications: async () => {
    try {
      const response = await api.post('/notifications/clear-read');
      return response.data;
    } catch (error) {
      console.error('notificationService.clearReadNotifications error:', error);
      throw error;
    }
  },
};

export default notificationService;
