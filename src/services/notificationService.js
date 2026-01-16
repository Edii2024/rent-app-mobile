import api from './index';

export const notificationService = {
  /**
   * Get all notifications
   */
  getNotifications: async (page = 1, unreadOnly = false) => {
    try {
      const response = await api.get('/notifications', {
        params: {
          page,
          per_page: 20,
          unread_only: unreadOnly ? 1 : 0,
        },
      });
      return response.data;
    } catch (error) {
      console.error('notificationService.getNotifications error:', error);
      throw error;
    }
  },

  /**
   * Get unread notification count
   */
  getUnreadCount: async () => {
    try {
      const response = await api.get('/notifications/unread-count');
      return response.data.unread_count || 0;
    } catch (error) {
      console.error('notificationService.getUnreadCount error:', error);
      return 0;
    }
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
