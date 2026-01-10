import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API_BASE = `${BACKEND_URL}/api`;

// Create axios instance
const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => api.post('/auth/register', data),
  selfRegister: (data) => api.post('/auth/self-register', data),
  getMe: () => api.get('/auth/me'),
};

// User Management APIs
export const usersAPI = {
  getAll: (params) => api.get('/users', { params }),
  getPending: () => api.get('/users/pending'),
  approve: (userId, data) => api.post(`/users/${userId}/approve`, null, { params: data }),
  reject: (userId) => api.post(`/users/${userId}/reject`),
  update: (userId, data) => api.put(`/users/${userId}`, data),
  resetPassword: (userId, newPassword) => api.post(`/users/${userId}/reset-password`, { new_password: newPassword }),
  delete: (userId) => api.delete(`/users/${userId}`),
};

// Schools APIs
export const schoolsAPI = {
  getAll: () => api.get('/schools'),
  getById: (id) => api.get(`/schools/${id}`),
  create: (data) => api.post('/schools', data),
  update: (id, data) => api.put(`/schools/${id}`, data),
  delete: (id) => api.delete(`/schools/${id}`),
};

// Teachers APIs
export const teachersAPI = {
  getAll: (params) => api.get('/teachers', { params }),
  create: (data) => api.post('/teachers', data),
  update: (id, data) => api.put(`/teachers/${id}`, data),
  delete: (id) => api.delete(`/teachers/${id}`),
};

// Students APIs
export const studentsAPI = {
  getAll: (params) => api.get('/students', { params }),
  getById: (id) => api.get(`/students/${id}`),
  create: (data) => api.post('/students', data),
  update: (id, data) => api.put(`/students/${id}`, data),
  delete: (id) => api.delete(`/students/${id}`),
  getCertificate: (id) => api.get(`/students/${id}/certificate`, { responseType: 'blob' }),
};

// Coaches APIs
export const coachesAPI = {
  getAll: (params) => api.get('/coaches', { params }),
  getById: (id) => api.get(`/coaches/${id}`),
  create: (data) => api.post('/coaches', data),
  update: (id, data) => api.put(`/coaches/${id}`, data),
  delete: (id) => api.delete(`/coaches/${id}`),
};

// Programs APIs
export const programsAPI = {
  getAll: () => api.get('/programs'),
  getById: (id) => api.get(`/programs/${id}`),
  create: (data) => api.post('/programs', data),
  update: (id, data) => api.put(`/programs/${id}`, data),
  delete: (id) => api.delete(`/programs/${id}`),
};

// Locations APIs
export const locationsAPI = {
  getAll: (params) => api.get('/locations', { params }),
  getById: (id) => api.get(`/locations/${id}`),
  create: (data) => api.post('/locations', data),
  update: (id, data) => api.put(`/locations/${id}`, data),
  delete: (id) => api.delete(`/locations/${id}`),
};

// Lessons APIs
export const lessonsAPI = {
  getAll: (params) => api.get('/lessons', { params }),
  getById: (id) => api.get(`/lessons/${id}`),
  create: (data) => api.post('/lessons', data),
  update: (id, data) => api.put(`/lessons/${id}`, data),
  complete: (id, notes) => api.post(`/lessons/${id}/complete`, null, { params: { notes } }),
  completeWithNotification: (id, notes, sendNotification = true) => 
    api.post(`/lessons/${id}/complete-with-notification`, null, { params: { notes, send_notification: sendNotification } }),
  delete: (id) => api.delete(`/lessons/${id}`),
  createBulk: (data) => api.post('/lessons/bulk', data),
};

// Certificate APIs
export const certificatesAPI = {
  getAll: (params) => api.get('/certificates', { params }),
  getStatus: (studentId) => api.get(`/students/${studentId}/certificate-status`),
  approve: (certificateId) => api.post(`/certificates/${certificateId}/approve`),
  revoke: (certificateId) => api.post(`/certificates/${certificateId}/revoke`),
  download: (studentId) => api.get(`/students/${studentId}/certificate`, { responseType: 'blob' }),
};

// Calendar APIs
export const calendarAPI = {
  getLessons: (params) => api.get('/calendar/lessons', { params }),
  rescheduleLesson: (lessonId, newDate, newCoachId, newLocationId) => 
    api.put(`/calendar/lessons/${lessonId}/reschedule`, null, { 
      params: { new_date: newDate, new_coach_id: newCoachId, new_location_id: newLocationId } 
    }),
};

// Dashboard APIs
export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
};

// Activity Logs APIs
export const activityLogsAPI = {
  getAll: (params) => api.get('/activity-logs', { params }),
};

// Notifications APIs
export const notificationsAPI = {
  getAll: (params) => api.get('/notifications', { params }),
  markRead: (id) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.put('/notifications/read-all'),
};

// Email Notifications APIs
export const emailNotificationsAPI = {
  send: (data) => api.post('/notifications/email/send', data),
  sendLessonReminder: (lessonId) => api.post(`/notifications/email/lesson-reminder/${lessonId}`),
  getAll: (params) => api.get('/notifications/email', { params }),
};

// Settings APIs
export const settingsAPI = {
  get: () => api.get('/settings'),
  update: (data) => api.put('/settings', data),
};

// Reports APIs
export const reportsAPI = {
  exportStudentsCSV: () => api.get('/reports/students/csv', { responseType: 'blob' }),
  exportStudentsPDF: () => api.get('/reports/students/pdf', { responseType: 'blob' }),
  exportLessonsCSV: () => api.get('/reports/lessons/csv', { responseType: 'blob' }),
};

// Upload APIs
export const uploadAPI = {
  uploadPhoto: (file, entityType, entityId) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('entity_type', entityType);
    formData.append('entity_id', entityId);
    return api.post('/upload/photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
};

// Parent Portal APIs
export const parentAPI = {
  register: (data) => {
    const formData = new FormData();
    Object.keys(data).forEach(key => formData.append(key, data[key]));
    return api.post('/parent/register', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  getChildren: () => api.get('/parent/children'),
  getChildLessons: (studentId) => api.get(`/parent/child/${studentId}/lessons`),
};

// Seed data
export const seedData = () => api.post('/seed-data');

// Landing Page Config APIs (Public + Admin)
export const landingAPI = {
  getConfig: () => api.get('/landing/config'),
  updateConfig: (data) => api.put('/landing/config', data),
  updateProgram: (programId, data) => api.put(`/landing/programs/${programId}`, data),
  updateLocation: (locationId, data) => api.put(`/landing/locations/${locationId}`, data),
  addTestimonial: (data) => api.post('/landing/testimonials', data),
  updateTestimonial: (testimonialId, data) => api.put(`/landing/testimonials/${testimonialId}`, data),
  deleteTestimonial: (testimonialId) => api.delete(`/landing/testimonials/${testimonialId}`),
  updateFeature: (featureId, data) => api.put(`/landing/features/${featureId}`, data),
};

// Enrollment APIs
export const enrollmentAPI = {
  create: (data) => api.post('/enrollments', data),
  getAll: (params) => api.get('/enrollments', { params }),
  getById: (id) => api.get(`/enrollments/${id}`),
  approve: (id) => api.post(`/enrollments/${id}/approve`),
  reject: (id, reason) => api.post(`/enrollments/${id}/reject`, null, { params: { reason } }),
};

export default api;
