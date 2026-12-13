import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getApiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  return err?.response?.data?.error || err?.response?.data?.message || err?.message || fallback;
}

export const authApi = {
  register: (payload) => apiClient.post('/auth/register', payload).then((res) => res.data),
  login: (payload) => apiClient.post('/auth/login', payload).then((res) => res.data),
};

export const eventsApi = {
  listUpcoming: () => apiClient.get('/events').then((res) => res.data),
  search: (params) => apiClient.get('/events/search', { params }).then((res) => res.data),
  create: (payload) => apiClient.post('/events', payload).then((res) => res.data),
  update: (id, payload) => apiClient.put(`/events/${id}`, payload).then((res) => res.data),
  remove: (id) => apiClient.delete(`/events/${id}`).then((res) => res.data),
  book: (id, tickets) => apiClient.post(`/events/${id}/book`, { tickets }).then((res) => res.data),
  addSeats: (id, seats) => apiClient.post(`/events/${id}/add-seats`, { seats }).then((res) => res.data),
};

export const bookingsApi = {
  listMine: () => apiClient.get('/bookings/me').then((res) => res.data),
  cancel: (id) => apiClient.post(`/bookings/${id}/cancel`).then((res) => res.data),
};

export default apiClient;
