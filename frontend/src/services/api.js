import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('civiq_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('civiq_token');
      localStorage.removeItem('civiq_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  adminRegister: (data) => api.post('/auth/admin/register', data),
  adminLogin: (data) => api.post('/auth/admin/login', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/me', data),
  googleAuth: (credential) => api.post('/auth/google', { credential }),
};

export const complaintsAPI = {
  create: (formData) =>
    api.post('/complaints', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getAll: (params) => api.get('/complaints', { params }),
  getNearby: (params) => api.get('/complaints/nearby', { params }),
  getMy: (params) => api.get('/complaints/my', { params }),
  getById: (id) => api.get(`/complaints/${id}`),
  upvote: (id) => api.put(`/complaints/${id}/upvote`),
  verify: (id, formData) =>
    api.post(`/complaints/${id}/verify`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getHeatmap: () => api.get('/complaints/heatmap'),
};

export const adminAPI = {
  getDashboard: () => api.get('/admin/dashboard'),
  getComplaints: (params) => api.get('/admin/complaints', { params }),
  assignComplaint: (id, data) => api.put(`/admin/complaints/${id}/assign`, data),
  updateStatus: (id, data) => api.put(`/admin/complaints/${id}/status`, data),
  escalateComplaint: (id, data) => api.put(`/admin/complaints/${id}/escalate`, data),
  getDepartments: () => api.get('/admin/departments'),
  createDepartment: (data) => api.post('/admin/departments', data),
  updateDepartment: (id, data) => api.put(`/admin/departments/${id}`, data),
  getOfficers: () => api.get('/admin/officers'),
  getHealthScore: () => api.get('/admin/health-score'),
  exportCSV: () => api.get('/admin/export', { responseType: 'blob' }),
};

export const analyticsAPI = {
  getWard: (ward) => api.get(`/analytics/ward/${ward}`),
  getCity: () => api.get('/analytics/city'),
  getHeatmap: () => api.get('/analytics/heatmap'),
  getTrends: (params) => api.get('/analytics/trends', { params }),
  getDepartments: () => api.get('/analytics/departments'),
  getHealthScore: () => api.get('/analytics/health-score'),
};

export const gamificationAPI = {
  getMyBadges: () => api.get('/gamification/my-badges'),
  getMyImpact: () => api.get('/gamification/my-impact'),
  getCitizenLeaderboard: (params) => api.get('/gamification/leaderboard/citizens', { params }),
  getDepartmentLeaderboard: () => api.get('/gamification/leaderboard/departments'),
  getUserProfile: (userId) => api.get(`/gamification/user/${userId}`),
};

export const aiAPI = {
  analyzeImage: (formData) =>
    api.post('/ai/analyze-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  verifyFix: (data) => api.post('/ai/verify-fix', data),
  analyzeText: (data) => api.post('/ai/analyze-text', data),
};

export default api;
