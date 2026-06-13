import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  timeout: 15000,
});

api.interceptors.response.use(
  res => res,
  err => {
    const message = err.response?.data?.error || err.message || 'Request failed';
    return Promise.reject(new Error(message));
  }
);

export const projectsApi = {
  list: () => api.get('/projects').then(r => r.data),
  get: (id) => api.get(`/projects/${id}`).then(r => r.data),
  create: (data) => api.post('/projects', data).then(r => r.data),
  delete: (id) => api.delete(`/projects/${id}`).then(r => r.data),
  getSegments: (id) => api.get(`/projects/${id}/segments`).then(r => r.data),
  updateSegment: (projectId, segId, data) =>
    api.put(`/projects/${projectId}/segments/${segId}`, data).then(r => r.data),
  exportXliff: (id) => `${api.defaults.baseURL}/projects/${id}/export`,
};

export const tmApi = {
  search: (q, sourceLang, targetLang, threshold = 0.5) =>
    api.get('/tm/search', { params: { q, sourceLang, targetLang, threshold } }).then(r => r.data),
  list: (params) => api.get('/tm', { params }).then(r => r.data),
  add: (data) => api.post('/tm', data).then(r => r.data),
  update: (id, data) => api.put(`/tm/${id}`, data).then(r => r.data),
  delete: (id) => api.delete(`/tm/${id}`).then(r => r.data),
};

export const glossaryApi = {
  lookup: (text, sourceLang, targetLang) =>
    api.get('/glossary/lookup', { params: { text, sourceLang, targetLang } }).then(r => r.data),
  list: (params) => api.get('/glossary', { params }).then(r => r.data),
  domains: () => api.get('/glossary/domains').then(r => r.data),
  add: (data) => api.post('/glossary', data).then(r => r.data),
  update: (id, data) => api.put(`/glossary/${id}`, data).then(r => r.data),
  delete: (id) => api.delete(`/glossary/${id}`).then(r => r.data),
  import: (data) => api.post('/glossary/import', data).then(r => r.data),
};

export const spellcheckApi = {
  check: (text, lang) => api.post('/spellcheck', { text, lang }).then(r => r.data),
  languages: () => api.get('/spellcheck/languages').then(r => r.data),
};

export default api;
