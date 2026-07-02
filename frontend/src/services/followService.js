import api from "./api";

const followService = {
  // Follow a user
  followUser: async (userId) => {
    try {
      const response = await api.post(`/api/follow/${userId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data?.message || "Failed to follow user";
    }
  },

  // Unfollow a user
  unfollowUser: async (userId) => {
    try {
      const response = await api.delete(`/api/unfollow/${userId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data?.message || "Failed to unfollow user";
    }
  },

  // Get following list
  getFollowing: async (userId) => {
    try {
      const response = await api.get(`/api/following/${userId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data?.message || "Failed to get following list";
    }
  },

  // Get followers list
  getFollowers: async (userId) => {
    try {
      const response = await api.get(`/api/followers/${userId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data?.message || "Failed to get followers list";
    }
  },

  // Check follow status
  getFollowStatus: async (userId) => {
    try {
      const response = await api.get(`/api/follow-status/${userId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data?.message || "Failed to get follow status";
    }
  },
};

export default followService;
