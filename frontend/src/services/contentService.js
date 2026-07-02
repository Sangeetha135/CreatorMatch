import axios from "axios";

const API_URL = process.env.REACT_APP_API_URL
  ? `${process.env.REACT_APP_API_URL}/api/content`
  : "/api/content";

// Configure axios to always send the token if it exists
axios.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Submit content with URL
export const submitContent = async (campaignId, contentData) => {
  try {
    const response = await axios.post(`${API_URL}/submit`, {
      campaignId,
      ...contentData,
    });
    return response.data;
  } catch (error) {
    console.error("Submit content error:", error.response?.data || error);
    throw error.response?.data?.message || "Failed to submit content";
  }
};

// Review submitted content (optional feedback when rejecting)
export const reviewContent = async (contentId, status, feedback = "") => {
  try {
    const body = { status: status.toString() };
    if (status === "rejected") {
      body.feedback = typeof feedback === "string" ? feedback.trim() : "";
    }
    const response = await axios.put(`${API_URL}/${contentId}/review`, body);
    return response.data;
  } catch (error) {
    console.error("Review content error:", error.response?.data || error);
    throw error.response?.data?.message || "Failed to review content";
  }
};

// Get content by ID
export const getContentById = async (contentId) => {
  try {
    const response = await axios.get(`${API_URL}/${contentId}`);
    return response.data;
  } catch (error) {
    console.error("Get content error:", error.response?.data || error);
    throw error.response?.data?.message || "Failed to fetch content";
  }
};

/** Save public YouTube URL after brand approved (creator only) */
export const savePublishedYoutubeUrl = async (contentId, publishedYoutubeUrl) => {
  try {
    const response = await axios.put(
      `${API_URL}/${contentId}/published-youtube`,
      { publishedYoutubeUrl }
    );
    return response.data;
  } catch (error) {
    console.error("Save published YouTube URL error:", error.response?.data || error);
    throw (
      error.response?.data?.message || "Failed to save YouTube link"
    );
  }
};

/** Refresh public YouTube stats (views / likes / comments) for a submission */
export const syncYoutubeMetrics = async (contentId) => {
  try {
    const response = await axios.post(
      `${API_URL}/${contentId}/sync-youtube-metrics`
    );
    return response.data;
  } catch (error) {
    console.error("Sync YouTube metrics error:", error.response?.data || error);
    throw (
      error.response?.data?.message || "Failed to refresh YouTube stats"
    );
  }
};
