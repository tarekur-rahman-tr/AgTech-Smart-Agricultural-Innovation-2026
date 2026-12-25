import axios from 'axios';
import * as mock from '../data/mock.js';

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

const http = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api' });

// Attach the login token to every request
http.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the saved login has expired, clear it and go to the login page
http.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isLoginCall = url.includes('/auth/login') || url.includes('/auth/register');
    const sentToken = Boolean(error.config?.headers?.Authorization);
    if (error.response?.status === 401 && !isLoginCall && sentToken) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

const wait = (ms = 500) => new Promise((r) => setTimeout(r, ms));
// Use sample data in mock mode, otherwise call the real backend
const run = async (mockFn, realFn) => (USE_MOCK ? (await wait(), mockFn()) : (await realFn()).data);

// ---- Auth ----
export const login = (d) => run(
  () => ({ token: 'demo-token', user: { id: 1, name: 'Demo Farmer', email: d.email, role: 'farmer', district: 'Dhaka' } }),
  () => http.post('/auth/login', d));
export const register = (d) => run(
  () => ({
    token: 'demo-token',
    user: {
      id: 1,
      name: d.name,
      email: d.email,
      role: d.role || 'farmer',
      district: d.district,
      division: d.division,
      upazila: d.upazila,
      union_name: d.union_name,
      village: d.village
    }
  }),
  () => http.post('/auth/register', d)
);
// ---- Diseases ----
export const getDiseases = () => run(() => mock.diseases, () => http.get('/diseases'));

// ---- Community ----
export const getPosts = () => run(() => [...mock.posts], () => http.get('/posts'));
export const createPost = (d) => run(() => {
  const { image, ...rest } = d;
  const p = { id: Date.now(), ...rest, author: 'You', district: '', comments: [] };
  mock.posts.unshift(p);
  return p;
}, () => {
  if (!d.image) return http.post('/posts', { title: d.title, body: d.body });
  const form = new FormData();
  form.append('title', d.title);
  form.append('body', d.body);
  form.append('image', d.image);
  return http.post('/posts', form);
});
export const addComment = (postId, text) => run(() => {
  const post = mock.posts.find((p) => p.id === postId);
  post.comments.push({ id: Date.now(), author: 'You', text });
  return post;
}, () => http.post(`/posts/${postId}/comments`, { text }));

// ---- Ask agronomist ----
export const getQuestions = () => run(() => [...mock.questions], () => http.get('/questions'));
export const askQuestion = (question, image) => run(() => {
  const q = { id: Date.now(), question, answer: '', status: 'pending', agronomist: '' };
  mock.questions.unshift(q);
  return q;
}, () => {
  if (!image) return http.post('/questions', { question });
  const form = new FormData();
  form.append('question', question);
  form.append('image', image);
  return http.post('/questions', form);
});

export const answerQuestion = (id, answer) => run(() => {
  const q = mock.questions.find((x) => x.id === id);
  if (q) { q.answer = answer; q.status = 'answered'; q.agronomist = 'You'; }
  return q;
}, () => http.put(`/questions/${id}/answer`, { answer }));

export const reportItem = (type, id, reason) => run(() => ({}), () => http.post('/reports', { type, id, reason }));
export const editProductImage = (id, file) => run(() => ({}), () => {
  const form = new FormData();
  form.append('image', file);
  return http.put(`/products/${id}/image`, form);
});
export const editQuestion = (id, question) => run(() => ({}), () => http.put(`/questions/${id}`, { question }));
export const editPost = (id, title, body) => run(() => ({}), () => http.put(`/posts/${id}`, { title, body }));
export const editComment = (postId, commentId, text) => run(() => ({}), () => http.put(`/posts/${postId}/comments/${commentId}`, { text }));
export const editProduct = (id, data) => run(() => ({}), () => http.put(`/products/${id}`, data));
export const deleteQuestion = (id) => run(() => ({}), () => http.delete(`/questions/${id}`));
export const deletePost = (id) => run(() => ({}), () => http.delete(`/posts/${id}`));
export const deleteComment = (postId, commentId) => run(() => ({}), () => http.delete(`/posts/${postId}/comments/${commentId}`));
export const deleteProduct = (id) => run(() => ({}), () => http.delete(`/products/${id}`));

// ---- Marketplace ----
export const getProducts = (params) => run(
  () => [...mock.products],
  () => http.get('/products', { params })
);

export const createProduct = (d) => run(() => {
  const p = {
    id: Date.now(),
    ...d,
    price: Number(d.price)
  };
  mock.products.unshift(p);
  return p;
}, () => {
  const form = new FormData();

  form.append('type', d.type);
  form.append('title', d.title);
  form.append('quantity', d.quantity || '');
  form.append('division', d.division || '');
  form.append('district', d.district);
  form.append('upazila', d.upazila || '');
  form.append('union_name', d.union_name || '');
  form.append('village', d.village || '');
  form.append('price', d.price);
  form.append('image', d.image);

  return http.post('/products', form);
});
	
// ---- User Profile ----
export const getProfile = () => run(
  () => ({ user: {} }),
  () => http.get('/users/profile')
);

export const updateProfile = (d) => run(
  () => ({ user: d }),
  () => http.put('/users/profile', d)
);

export const uploadProfilePhoto = (file) => run(
  () => ({ message: 'Demo photo upload.', image_url: URL.createObjectURL(file) }),
  () => {
    const form = new FormData();
    form.append('image', file);
    return http.put('/users/profile/photo', form);
  }
);

export const changePassword = (d) => run(
  () => ({ message: 'Demo password updated.' }),
  () => http.put('/users/password', d)
);

export const deleteAccount = () => run(
  () => ({ message: 'Demo account deleted.' }),
  () => http.delete('/users/account')
);

// ---- Weather ----
// getWeather('Dhaka') or getWeather({ district, upazila }) or getWeather({ lat, lon })
export const getWeather = (place) => {
  const params = typeof place === 'string' ? { district: place } : place;
  return run(() => mock.makeWeather(params.district || 'Dhaka'), () => http.get('/weather', { params }));
};


// ---- AI detection ----
export const detectDisease = (file, crop) => run(
  () => ({
    success: true,
    crop,
    status: 'not_sure',
    disease: null,
    confidence: 0,
    message: 'Mock detection is not available.',
    predictions: []
  }),
  () => {
    const form = new FormData();
    form.append('image', file);
    form.append('crop', crop);
    return http.post('/detect', form);
  }
);


// ---- Admin ----
export const adminStats = () => run(() => ({ users: 0, products: 0, posts: 0, pendingQuestions: 0 }), () => http.get('/admin/stats'));
export const adminList = (what) => run(() => [], () => http.get(`/admin/${what}`));
export const adminDelete = (what, id) => run(() => ({}), () => http.delete(`/admin/${what}/${id}`));
export const adminAddDisease = (d) => run(() => ({}), () => {
  const { image, ...text } = d;
  if (!image) return http.post('/admin/diseases', text);
  const form = new FormData();
  Object.entries(text).forEach(([key, value]) => form.append(key, value));
  form.append('image', image);
  return http.post('/admin/diseases', form);
});

export const getDetectionStatus = () => run(
  () => ({ online: true, modelsReady: true, availableCrops: [] }),
  () => http.get('/detect/status')
);
export const getDetectionHistory = () => run(() => [], () => http.get('/detect/history'));

export const districts = mock.districts;
