import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../features/auth/authSlice";
import campaignReducer from "../features/campaigns/campaignSlice";

// Load state from localStorage
const loadState = () => {
  try {
    const serializedState = localStorage.getItem("auth");
    if (serializedState === null) {
      return undefined;
    }
    return JSON.parse(serializedState);
  } catch (err) {
    console.error("Error loading state:", err);
    return undefined;
  }
};

// Save state to localStorage
const saveState = (state) => {
  try {
    const serializedState = JSON.stringify(state);
    localStorage.setItem("auth", serializedState);
  } catch (err) {
    console.error("Error saving state:", err);
  }
};

// Preload state (only auth is persisted)
const preloadedState = {
  auth: loadState(),
};

// Configure Redux store
export const store = configureStore({
  reducer: {
    auth: authReducer,
    campaigns: campaignReducer,
  },
  preloadedState,
});

// Subscribe to store changes (persist auth only)
store.subscribe(() => {
  saveState(store.getState().auth);
});
