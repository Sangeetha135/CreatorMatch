import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../services/api";
import authService from "../../services/authService";
import axios from "../../utils/axiosConfig";

// Get user from localStorage
const user = JSON.parse(localStorage.getItem("user"));

// Async thunk for login
export const login = createAsyncThunk(
  "auth/login",
  async (userData, thunkAPI) => {
    try {
      const response = await axios.post("/api/users/login", userData);
      if (response.data) {
        // Store user data in localStorage
        localStorage.setItem("user", JSON.stringify(response.data));
        // Store token using authService
        if (response.data.token) {
          authService.setToken(response.data.token);
        }
        return response.data;
      }
    } catch (error) {
      const message = error.response?.data?.message || error.message;
      return thunkAPI.rejectWithValue(message);
    }
  }
);

// Async thunk for brand registration
export const registerBrand = createAsyncThunk(
  "auth/registerBrand",
  async (userData, { rejectWithValue }) => {
    try {
      const response = await api.post("/api/users/register/brand", userData);
      if (response.data) {
        // Store token if it's in the response
        if (response.data.token) {
          authService.setToken(response.data.token);
        }
        return response.data;
      }
    } catch (error) {
      console.error("Registration error details:", error.response?.data);
      if (error.response && error.response.data) {
        return rejectWithValue(error.response.data.message);
      }
      return rejectWithValue("Registration failed. Please try again.");
    }
  }
);

// Async thunk for influencer registration
export const registerInfluencer = createAsyncThunk(
  "auth/registerInfluencer",
  async (userData, { rejectWithValue }) => {
    try {
      const response = await api.post("/api/users/register/influencer", userData);
      if (response.data) {
        // Store user data in localStorage
        localStorage.setItem("user", JSON.stringify(response.data));
        // Store token if it's in the response
        if (response.data.token) {
          localStorage.setItem("token", response.data.token);
          authService.setToken(response.data.token);
        }
        return response.data;
      }
    } catch (error) {
      console.error("Registration error details:", error.response?.data);
      if (error.response && error.response.data) {
        return rejectWithValue(error.response.data.message);
      }
      return rejectWithValue("Registration failed. Please try again.");
    }
  }
);

// Async thunk for email verification
export const verifyEmail = createAsyncThunk(
  "auth/verifyEmail",
  async ({ email, code }, { rejectWithValue }) => {
    try {
      const response = await api.post("/api/users/verify-email", { email, code });
      if (response.data) {
        // Store user data and token in localStorage
        localStorage.setItem("user", JSON.stringify(response.data));
        if (response.data.token) {
          localStorage.setItem("token", response.data.token);
          authService.setToken(response.data.token);
        }
        return response.data;
      }
    } catch (error) {
      if (error.response && error.response.data.message) {
        return rejectWithValue(error.response.data.message);
      }
      return rejectWithValue("Failed to verify email");
    }
  }
);

// Async thunk for resending verification code
export const resendVerificationCode = createAsyncThunk(
  "auth/resendVerificationCode",
  async ({ email }, { rejectWithValue }) => {
    try {
      const response = await api.post("/api/users/resend-verification", { email });
      return response.data;
    } catch (error) {
      if (error.response && error.response.data.message) {
        return rejectWithValue(error.response.data.message);
      }
      return rejectWithValue("Failed to resend verification code");
    }
  }
);

// Logout user
export const logout = createAsyncThunk("auth/logout", async () => {
  // Clear all auth-related data from localStorage
  localStorage.removeItem("user");
  localStorage.removeItem("token");
  localStorage.clear(); // Clear any other potential auth data
  // Reset any auth tokens in the auth service
  authService.setToken(null);
});

// Create the auth slice
const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: user || null,
    isLoading: false,
    isError: false,
    isSuccess: false,
    message: "",
  },
  reducers: {
    reset: (state) => {
      state.isLoading = false;
      state.isError = false;
      state.isSuccess = false;
      state.message = "";
    },
    mergeUser: (state, action) => {
      if (!state.user) return;
      state.user = { ...state.user, ...action.payload };
      const stored = authService.getUser();
      if (stored) {
        authService.setUser({ ...stored, ...action.payload });
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Handle Login
      .addCase(login.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isSuccess = true;
        state.user = action.payload;
      })
      .addCase(login.rejected, (state, action) => {
        state.isLoading = false;
        state.isError = true;
        state.message = action.payload;
        state.user = null;
      })
      // Handle Brand Registration
      .addCase(registerBrand.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerBrand.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.token = authService.getToken();
        state.error = null;
      })
      .addCase(registerBrand.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Registration failed";
      })
      // Handle Influencer Registration
      .addCase(registerInfluencer.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerInfluencer.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.token = action.payload.token;
        state.error = null;
        state.isVerified = false;
      })
      .addCase(registerInfluencer.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Registration failed";
      })
      // Handle Email Verification
      .addCase(verifyEmail.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(verifyEmail.fulfilled, (state, action) => {
        state.loading = false;
        state.isVerified = true;
        state.user = action.payload;
        state.token = action.payload.token;
        state.error = null;
      })
      .addCase(verifyEmail.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Handle Resending Verification Code
      .addCase(resendVerificationCode.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(resendVerificationCode.fulfilled, (state) => {
        state.loading = false;
        state.error = null;
      })
      .addCase(resendVerificationCode.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to resend code";
      })
      // Handle Logout
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.isSuccess = false;
        state.isError = false;
        state.message = "";
      });
  },
});

export const { reset, mergeUser } = authSlice.actions;
export default authSlice.reducer;
