import { create } from 'zustand';
import { complaintsAPI } from '../services/api';

export const useComplaintStore = create((set) => ({
  complaints: [],
  currentComplaint: null,
  loading: false,
  pagination: { total: 0, page: 1, pages: 1 },
  filters: { status: '', issueType: '', ward: '', severity: '', sort: 'newest', search: '' },

  setFilters: (newFilters) =>
    set((state) => ({ filters: { ...state.filters, ...newFilters } })),

  fetchComplaints: async (params = {}) => {
    set({ loading: true });
    try {
      const { data } = await complaintsAPI.getAll(params);
      set({ complaints: data.complaints, pagination: data.pagination, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  fetchMyComplaints: async (params = {}) => {
    set({ loading: true });
    try {
      const { data } = await complaintsAPI.getMy(params);
      set({ complaints: data.complaints, pagination: data.pagination, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  fetchComplaintById: async (id) => {
    set({ loading: true });
    try {
      const { data } = await complaintsAPI.getById(id);
      set({ currentComplaint: data.complaint, loading: false });
      return data.complaint;
    } catch {
      set({ loading: false });
      return null;
    }
  },

  clearCurrent: () => set({ currentComplaint: null }),
}));
