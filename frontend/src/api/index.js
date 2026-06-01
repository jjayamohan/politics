import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
    return Promise.reject(err);
  }
);

// Candidates
export const getCandidates = (params) => api.get("/candidates", { params });
export const getCandidateFilters = () => api.get("/candidates/filters");
export const getCandidate = (id) => api.get(`/candidates/${id}`);
export const createCandidate = (data) => api.post("/candidates", data);
export const updateCandidate = (id, data) => api.put(`/candidates/${id}`, data);

// Reviews
export const getReviews = (candidateId, params) =>
  api.get(`/candidates/${candidateId}/reviews`, { params });
export const createReview = (candidateId, data) =>
  api.post(`/candidates/${candidateId}/reviews`, data);
export const voteReview = (reviewId, vote) =>
  api.put(`/reviews/${reviewId}/vote`, { vote });
export const flagReview = (reviewId, reason) =>
  api.post(`/reviews/${reviewId}/flag`, { reason });
export const deleteReview = (reviewId) => api.delete(`/reviews/${reviewId}`);

// Articles
export const getArticles = (candidateId, params) =>
  api.get(`/candidates/${candidateId}/articles`, { params });
export const submitArticle = (candidateId, url) =>
  api.post(`/candidates/${candidateId}/articles`, { url });
export const voteArticle = (articleId, vote) =>
  api.put(`/articles/${articleId}/vote`, { vote });
export const flagArticle = (articleId, reason) =>
  api.post(`/articles/${articleId}/flag`, { reason });

// Auth
export const register = (data) => api.post("/auth/register", data);
export const login = (data) => api.post("/auth/login", data);
export const getMe = () => api.get("/auth/me");
export const googleAuth = (id_token) => api.post("/auth/google", { id_token });

// Admin
export const getAdminFlagged = () => api.get("/admin/flagged");
export const getAdminStats = () => api.get("/admin/stats");
export const approveArticle = (id) => api.post(`/admin/articles/${id}/approve`);
export const rejectArticle = (id) => api.post(`/admin/articles/${id}/reject`);
export const deleteReviewAdmin = (id) => api.delete(`/admin/reviews/${id}`);
export const refreshSentiment = (id) => api.post(`/admin/sentiment/refresh/${id}`);
export const getAdminUsers = () => api.get("/admin/users");
export const makeAdmin = (id) => api.post(`/admin/users/${id}/make-admin`);
