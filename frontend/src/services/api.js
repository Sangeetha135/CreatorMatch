import axios from "axios";
import authService from "./authService";

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "",
});

// Add request interceptor to include auth token
api.interceptors.request.use(
  (config) => {
    const token = authService.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor to handle auth errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // 401 with reconnectRequired = YouTube/OAuth needs reconnect, not expired JWT
      if (error.response?.data?.reconnectRequired) {
        return Promise.reject(error);
      }
      authService.clearAuth();
      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;
