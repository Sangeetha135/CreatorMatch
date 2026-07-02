import axios from "axios";

const API_URL = "/api/notifications";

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

// Get all notifications for the logged-in user
export const getNotifications = async () => {
  try {
    console.log("Fetching notifications from:", API_URL);
    const response = await axios.get(API_URL);
    console.log("Raw notification response:", response);
    console.log("Notification data:", response.data);
    console.log(
      "ALL_INVITATIONS_REJECTED notifications:",
      response.data.filter((n) => n.type === "ALL_INVITATIONS_REJECTED")
    );
    return response.data;
  } catch (error) {
    console.error("Notification fetch error:", error);
    throw error.response?.data?.message || "Failed to fetch notifications";
  }
};

// Mark a notification as read
export const markAsRead = async (notificationId) => {
  try {
    const response = await axios.put(`${API_URL}/${notificationId}/read`);
    return response.data;
  } catch (error) {
    throw (
      error.response?.data?.message || "Failed to mark notification as read"
    );
  }
};

// Mark all notifications as read
export const markAllAsRead = async () => {
  try {
    const response = await axios.put(`${API_URL}/read-all`);
    return response.data;
  } catch (error) {
    throw (
      error.response?.data?.message ||
      "Failed to mark all notifications as read"
    );
  }
};

// Get unread notifications count
export const getUnreadCount = async () => {
  try {
    const token = localStorage.getItem("token");
    if (!token) {
      throw new Error("No authentication token found");
    }

    const response = await fetch("/api/notifications/unread-count", {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      if (
        response.status === 503 ||
        response.status === 502 ||
        response.status === 500
      ) {
        console.error("Backend server not available");
        return 0; // Return 0 as default when server is not available
      }
      throw new Error("Failed to fetch unread count");
    }

    const data = await response.json();
    return data.count;
  } catch (error) {
    console.error("Error fetching unread notifications count:", error);
    return 0; // Return 0 as default in case of any error
  }
};
