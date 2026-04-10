import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// ─── Axios instance ───────────────────────────────────────────────────────────
const api = axios.create({
    baseURL: BASE_URL,
    headers: { 'Content-Type': 'application/json' },
    timeout: 15000,
});

// ─── Request interceptor — attach access token & language ───────────────
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('access_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    const lang = localStorage.getItem('crop_lang');
    if (lang) config.headers['Accept-Language'] = lang;
    return config;
});

// ─── Response interceptor — auto-refresh on 401 ───────────────────────────────
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
    failedQueue.forEach(prom => error ? prom.reject(error) : prom.resolve(token));
    failedQueue = [];
};

api.interceptors.response.use(
    (res) => res,
    async (error) => {
        const original = error.config;
        if (error.response?.status === 401 && !original._retry) {
            original._retry = true;
            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                }).then(token => {
                    original.headers.Authorization = `Bearer ${token}`;
                    return api(original);
                });
            }
            isRefreshing = true;
            try {
                const refresh_token = localStorage.getItem('refresh_token');
                if (!refresh_token) throw new Error('No refresh token');
                const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refresh_token });
                localStorage.setItem('access_token', data.access_token);
                processQueue(null, data.access_token);
                original.headers.Authorization = `Bearer ${data.access_token}`;
                return api(original);
            } catch (err) {
                processQueue(err, null);
                localStorage.clear();
                window.location.href = '/login';
                return Promise.reject(err);
            } finally {
                isRefreshing = false;
            }
        }
        return Promise.reject(error);
    }
);

// ─── Auth API methods ─────────────────────────────────────────────────────────
export const authApi = {
    register: (payload) => api.post('/auth/register', payload).then(r => r.data),
    login: (payload) => api.post('/auth/login', payload).then(r => r.data),
    logout: (payload) => api.post('/auth/logout', payload).then(r => r.data),
    refresh: (payload) => api.post('/auth/refresh', payload).then(r => r.data),
    getMe: () => api.get('/auth/me').then(r => r.data),
    updateMe: (payload) => api.put('/auth/me', payload).then(r => r.data),
    changePassword: (payload) => api.put('/auth/me/password', payload).then(r => r.data),
};

export default api;
