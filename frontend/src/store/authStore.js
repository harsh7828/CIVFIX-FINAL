import { create } from 'zustand';
import { authAPI } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';

export const useAuthStore = create((set, get) => ({
  user: JSON.parse(localStorage.getItem('civiq_user') || 'null'),
  token: localStorage.getItem('civiq_token') || null,
  isAuthenticated: !!localStorage.getItem('civiq_token'),
  loading: false,
  error: null,

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await authAPI.login({ email, password });
      localStorage.setItem('civiq_token', data.token);
      localStorage.setItem('civiq_user', JSON.stringify(data.user));
      connectSocket();
      set({ user: data.user, token: data.token, isAuthenticated: true, loading: false });
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || 'Login failed';
      set({ error: msg, loading: false });
      throw new Error(msg);
    }
  },

  adminLogin: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await authAPI.adminLogin({ email, password });
      localStorage.setItem('civiq_token', data.token);
      localStorage.setItem('civiq_user', JSON.stringify(data.user));
      connectSocket();
      set({ user: data.user, token: data.token, isAuthenticated: true, loading: false });
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || 'Login failed';
      set({ error: msg, loading: false });
      throw new Error(msg);
    }
  },

  register: async (userData) => {
    set({ loading: true, error: null });
    try {
      const { data } = await authAPI.register(userData);
      localStorage.setItem('civiq_token', data.token);
      localStorage.setItem('civiq_user', JSON.stringify(data.user));
      connectSocket();
      set({ user: data.user, token: data.token, isAuthenticated: true, loading: false });
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || 'Registration failed';
      set({ error: msg, loading: false });
      throw new Error(msg);
    }
  },

  adminRegister: async (userData) => {
    set({ loading: true, error: null });
    try {
      const { data } = await authAPI.adminRegister(userData);
      localStorage.setItem('civiq_token', data.token);
      localStorage.setItem('civiq_user', JSON.stringify(data.user));
      connectSocket();
      set({ user: data.user, token: data.token, isAuthenticated: true, loading: false });
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || 'Admin registration failed';
      set({ error: msg, loading: false });
      throw new Error(msg);
    }
  },

  googleLogin: async (credential) => {
    set({ loading: true, error: null });
    try {
      const { data } = await authAPI.googleAuth(credential);
      localStorage.setItem('civiq_token', data.token);
      localStorage.setItem('civiq_user', JSON.stringify(data.user));
      connectSocket();
      set({ user: data.user, token: data.token, isAuthenticated: true, loading: false });
      return data;
    } catch (error) {
      const msg = error.response?.data?.message || 'Google sign-in failed';
      set({ error: msg, loading: false });
      throw new Error(msg);
    }
  },

  logout: () => {
    localStorage.removeItem('civiq_token');
    localStorage.removeItem('civiq_user');
    disconnectSocket();
    set({ user: null, token: null, isAuthenticated: false, error: null });
  },

  fetchUser: async () => {
    try {
      const { data } = await authAPI.getMe();
      localStorage.setItem('civiq_user', JSON.stringify(data.user));
      set({ user: data.user });
    } catch {
      get().logout();
    }
  },

  updateLanguage: async (language) => {
    const { user } = get();
    // Update local state immediately for responsiveness
    if (user) {
      const updatedUser = { ...user, language };
      localStorage.setItem('civiq_user', JSON.stringify(updatedUser));
      set({ user: updatedUser });
    }
    // Persist to backend
    try {
      await authAPI.updateProfile({ language });
    } catch {
      // Silently fail — local update is sufficient
    }
  },

  clearError: () => set({ error: null }),
}));