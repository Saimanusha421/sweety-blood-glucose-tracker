const BASE_URL = import.meta.env.VITE_API_URL || '';
const TOKEN_KEY = 'sweety.token';

// Note: localStorage keeps the demo simple, but it is readable by any script on the page.
// See "What I'd improve" in the README (httpOnly cookie).
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** An error with a message that is safe to show to the user. */
export class ApiError extends Error {
  constructor(message, { status, field, code } = {}) {
    super(message);
    this.status = status;
    this.field = field;
    this.code = code;
  }
}

let onUnauthorized = () => {};
/** Lets the auth provider react when the server says our token is no longer valid. */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response; handled below.
  }

  if (!response.ok) {
    if (response.status === 401 && auth) onUnauthorized();
    const err = data?.error;
    throw new ApiError(err?.message || 'Something went wrong. Please try again.', {
      status: response.status,
      field: err?.field,
      code: err?.code,
    });
  }

  return data;
}

export const api = {
  register: (body) => request('/api/auth/register', { method: 'POST', body, auth: false }),
  login: (body) => request('/api/auth/login', { method: 'POST', body, auth: false }),
  me: () => request('/api/auth/me'),

  listReadings: ({ page = 1, limit = 10 } = {}) =>
    request(`/api/readings?page=${page}&limit=${limit}`),
  createReading: (body) => request('/api/readings', { method: 'POST', body }),
  updateReading: (id, body) => request(`/api/readings/${id}`, { method: 'PUT', body }),
  deleteReading: (id) => request(`/api/readings/${id}`, { method: 'DELETE' }),

  getReports: (date) => request(`/api/reports?date=${encodeURIComponent(date)}`),
};
