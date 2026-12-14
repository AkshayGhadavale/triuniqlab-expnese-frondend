// Empty = same site (local dev, or backend serving the app). On Netlify set VITE_API_URL to the backend address.
const API_BASE = (
  import.meta.env.VITE_API_URL ||
  'https://latesttriuniqmangerbackend.onrender.com'
).replace(/\/+$/, '');
const TOKEN_KEY = 'tul_token';
const USER_KEY = 'tul_user';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const getUser = () => {
  try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
};
export const setUser = (u) => localStorage.setItem(USER_KEY, JSON.stringify(u));
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

const RANK = { viewer: 1, member: 2, admin: 3 };
export const hasRole = (min) => (RANK[getUser()?.role] || 0) >= RANK[min];

async function handle(res, path) {
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/auth/login') {
    clearToken();
    window.location.href = '/login';
  }
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

// fetch() throws a vague "Failed to fetch" when the phone has no signal; give a clear message instead.
async function send(path, init) {
  try {
    return await fetch(`${API_BASE}/api${path}`, init);
  } catch {
    throw new Error('No internet connection. Check your network and try again.');
  }
}
const authHeader = () => (getToken() ? { Authorization: `Bearer ${getToken()}` } : {});

async function request(path, options = {}) {
  const res = await send(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  return handle(res, path);
}

async function upload(path, file) {
  const fd = new FormData();
  fd.append('file', file);
  const res = await send(path, { method: 'POST', headers: authHeader(), body: fd });
  return handle(res, path);
}

// Downloads a protected file (Excel / backup) using the login token.
async function download(path, fallbackName) {
  const res = await send(path, { headers: authHeader() });
  if (!res.ok) return handle(res, path); // throws with the server's message
  const blob = await res.blob();
  const m = /filename="?([^";]+)"?/.exec(res.headers.get('Content-Disposition') || '');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = m ? m[1] : fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export const api = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  changePassword: (currentPassword, newPassword) =>
    request('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } }),

  listProjects: () => request('/projects'),
  getProject: (id) => request(`/projects/${id}`),
  createProject: (body) => request('/projects', { method: 'POST', body }),
  updateProject: (id, body) => request(`/projects/${id}`, { method: 'PUT', body }),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),

  listUsers: () => request('/users'),
  createUser: (body) => request('/users', { method: 'POST', body }),
  updateUser: (id, body) => request(`/users/${id}`, { method: 'PUT', body }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),

  reminderStatus: () => request('/reminders/status'),
  runReminders: () => request('/reminders/run', { method: 'POST' }),
  testReminders: () => request('/reminders/test', { method: 'POST' }),

  importExcel: (file, dryRun) => upload(`/import/excel${dryRun ? '?dryRun=1' : ''}`, file),

  activity: (query) => request(`/activity?${query}`),
  backupStatus: () => request('/backup/status'),
  runBackup: () => request('/backup/run', { method: 'POST' }),
  download,

  // Profit Distribution
  listProfitDistributions: (projectId) => request(`/profit-distribution/${projectId}`),
  getAllProfitDistributions: () => request('/profit-distribution'),
  getAvailableProfit: (projectId) => request(`/profit-distribution/${projectId}/available`),
  createProfitDistribution: (body) => request('/profit-distribution', { method: 'POST', body }),
  updateProfitDistribution: (id, body) => request(`/profit-distribution/${id}`, { method: 'PUT', body }),
  deleteProfitDistribution: (id) => request(`/profit-distribution/${id}`, { method: 'DELETE' }),
  addProjectMember: (projectId, userId) => request(`/profit-distribution/${projectId}/members`, { method: 'POST', body: { userId } }),
  removeProjectMember: (projectId, userId) => request(`/profit-distribution/${projectId}/members/${userId}`, { method: 'DELETE' }),
};
