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

const wait = (ms = 500) => new Promise((r) => setTimeout(r, ms));
// Use sample data in mock mode, otherwise call the real backend
const run = async (mockFn, realFn) => (USE_MOCK ? (await wait(), mockFn()) : (await realFn()).data);

// ---- Auth ----
export const login = (d) => run(
  () => ({ token: 'demo-token', user: { id: 1, name: 'Demo Farmer', email: d.email, role: 'farmer', district: 'Dhaka' } }),
  () => http.post('/auth/login', d));
export const register = (d) => run(
  () => ({ token: 'demo-token', user: { id: 1, name: d.name, email: d.email, role: 'farmer', district: d.district } }),
  () => http.post('/auth/register', d));

// ---- Diseases ----
export const getDiseases = () => run(() => mock.diseases, () => http.get('/diseases'));

// ---- Community ----
export const getPosts = () => run(() => [...mock.posts], () => http.get('/posts'));
export const createPost = (d) => run(() => {
  const p = { id: Date.now(), ...d, author: 'You', district: '', comments: [] };
  mock.posts.unshift(p);
  return p;
}, () => http.post('/posts', d));
export const addComment = (postId, text) => run(() => {
  const post = mock.posts.find((p) => p.id === postId);
  post.comments.push({ id: Date.now(), author: 'You', text });
  return post;
}, () => http.post(`/posts/${postId}/comments`, { text }));

// ---- Ask agronomist ----
export const getQuestions = () => run(() => [...mock.questions], () => http.get('/questions'));
export const askQuestion = (question) => run(() => {
  const q = { id: Date.now(), question, answer: '', status: 'pending', agronomist: '' };
  mock.questions.unshift(q);
  return q;
}, () => http.post('/questions', { question }));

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
  form.append('district', d.district);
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
export const getWeather = (district) => run(() => mock.makeWeather(district), () => http.get('/weather', { params: { district } }));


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


export const districts = mock.districts;
