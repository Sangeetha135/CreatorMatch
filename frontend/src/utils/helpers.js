import { formatINR } from "./currency";

// Token management
export const setToken = (token) => {
    localStorage.setItem('token', token);
};

export const getToken = () => {
    return localStorage.getItem('token');
};

export const removeToken = () => {
    localStorage.removeItem('token');
};

/** Display money amounts as Indian Rupees (same as campaign budgets in-app). */
export const formatCurrency = (amount) => formatINR(amount);

// Format date
export const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
};

// Validate email
export const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
};

// Format numbers (e.g., for subscribers count)
export const formatNumber = (num) => {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
};

// YouTube URL validator
export const isValidYouTubeUrl = (url) => {
    const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+$/;
    return youtubeRegex.test(url);
};

// Extract YouTube channel ID from URL
export const extractChannelId = (url) => {
    const regex = /channel\/([^\/\?]+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
};

// Calculate engagement rate
export const calculateEngagementRate = (likes, comments, views) => {
    if (!views || views === 0) return 0;
    return (((likes + comments) / views) * 100).toFixed(2);
};
