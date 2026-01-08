import { api } from './index';

export const getNawecTokenHistory = async (userId) => {
  // You may want to filter by tenant or landlord, or fetch by property/unit
  // This assumes a backend endpoint like /api/nawec/tokens?user_id=xxx
  const response = await api.get(`/nawec/tokens?user_id=${userId}`);
  return response.data || [];
};
