import AsyncStorage from '@react-native-async-storage/async-storage';

// Expo Go on a physical phone cannot reach localhost. Override this through the
// EXPO_PUBLIC_API_BASE_URL environment variable or set a LAN IP that matches
// the machine running the backend.
const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'http://192.168.100.3:4000';

const TOKEN_KEY = 'greentrade_token';
const USER_KEY = 'greentrade_user';

let authToken = null;

export function getAuthToken() {
  return authToken;
}

export async function saveSession(token, user) {
  authToken = token;
  await AsyncStorage.setItem(TOKEN_KEY, token);
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function loadSession() {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  const userJson = await AsyncStorage.getItem(USER_KEY);
  if (token && userJson) {
    authToken = token;
    return { token, user: JSON.parse(userJson) };
  }
  return { token: null, user: null };
}

export async function clearSession() {
  authToken = null;
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
}

export async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  try {
    // Create an abort controller with 30 second timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    let data;
    try {
      data = await res.json();
    } catch {
      data = {};
    }

    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(`Request timed out. Backend server at ${API_BASE_URL} is not responding. Make sure the server is running.`);
    }
    throw new Error(error.message || 'Network error. Please check your connection and ensure the backend server is running.');
  }
}

export const authApi = {
  login: ({ email, password }) => request('/api/auth/login', { method: 'POST', body: { email, password } }),
  signup: ({ name, email, password, role, phone, organization, receiving_account, bank_name, branch_code }) =>
    request('/api/auth/signup', { method: 'POST', body: { name, email, password, role, phone, organization, receiving_account, bank_name, branch_code } }),
};

export const usersApi = {
  me: () => request('/api/users/me'),
  updateMe: ({ cnic, phone, receiving_account, bank_name, branch_code, language }) =>
    request('/api/users/me', { method: 'PATCH', body: { cnic, phone, receiving_account, bank_name, branch_code, language } }),
  // Tell the server which language the user reads, so push notifications
  // arrive in that language. Fire-and-forget; failures are non-fatal.
  setLanguage: language => request('/api/users/me', { method: 'PATCH', body: { language } }).catch(() => {}),
};
export const chatApi = {
  send: (message, history, language) => request('/api/chat', { method: 'POST', body: { message, history, language } }),
};

export const dmApi = {
  conversations: () => request('/api/dm/conversations'),
  messages: (convId) => request(`/api/dm/conversations/${convId}/messages`),
  sendMessage: (convId, body) => request(`/api/dm/conversations/${convId}/messages`, { method: 'POST', body: { body } }),
  startConversation: (credit_id, body) => request('/api/dm/conversations', { method: 'POST', body: { credit_id, body } }),
  unread: () => request('/api/dm/unread'),
};

export const kycApi = {
  submit: (selfie_url, cnic_front_url, cnic_back_url, selfie_video_url) =>
    request('/api/kyc', { method: 'POST', body: { selfie_url, cnic_front_url, cnic_back_url, selfie_video_url } }),
  myStatus: () => request('/api/kyc/me'),
  adminList: () => request('/api/kyc'),
  review: (id, action, admin_note) =>
    request(`/api/kyc/${id}`, { method: 'PATCH', body: { action, admin_note } }),
};

export const landRecordsApi = {
  byCnic: (cnic) => request(`/api/plots/land-records?cnic=${encodeURIComponent(cnic)}`),
};

export const plotsApi = {
  mine: () => request('/api/plots/mine'),
  get: (id) => request(`/api/plots/${id}`),
  all: () => request('/api/plots'),
  create: (payload) => request('/api/plots', { method: 'POST', body: payload }),
  review: (id, action, comment) => request(`/api/plots/${id}/review`, { method: 'PATCH', body: { action, comment } }),
};

export const creditsApi = {
  mine: () => request('/api/credits/mine'),
  earnings: () => request('/api/credits/earnings'),
  estimatePrice: (id) => request(`/api/credits/${id}/estimate-price`),
  list: (id, listed_price) => request(`/api/credits/${id}/list`, { method: 'POST', body: { listed_price } }),
  // Server caps a page at 50 — fetch the full page so search/filters see more than the default 20
  marketplace: () => request('/api/credits/marketplace?limit=50'),
  purchases: () => request('/api/credits/purchases'),
  checkout: (creditId) => request(`/api/safepay/checkout/${creditId}`, { method: 'POST' }),
  checkStatus: (tracker) => request(`/api/safepay/status/${tracker}`),
  certificateUrl: (creditId) => `${API_BASE_URL}/api/credits/${creditId}/certificate`,
  raiseDispute: (id, reason) => request(`/api/credits/${id}/dispute`, { method: 'POST', body: { reason } }),
};

export const adminApi = {
  payouts: () => request('/api/credits/payouts'),
  markPayoutPaid: (creditId) => request(`/api/credits/${creditId}/payout`, { method: 'PATCH' }),
  recheckNdvi: (creditId) => request(`/api/credits/${creditId}/recheck-ndvi`, { method: 'POST' }),
  analytics: () => request('/api/admin/analytics'),
  certificateUrl: (creditId) => `${API_BASE_URL}/api/credits/${creditId}/certificate`,
  disputes: () => request('/api/credits/disputes'),
  resolveDispute: (id, action, admin_note) =>
    request(`/api/credits/${id}/dispute/resolve`, { method: 'PATCH', body: { action, admin_note } }),
};

// Speech-to-text (Whisper on the server). language: 'ur' | 'en'
export const voiceApi = {
  transcribe: async (fileUri, mimeType, language) => {
    const base64 = await readFileBase64(fileUri);
    return request('/api/voice/transcribe', { method: 'POST', body: { base64, mimeType, language } });
  },
};

export const carbonPriceApi = {
  schema: () => request('/api/carbon-price/schema'),
  predict: (inputs) => request('/api/carbon-price/predict', { method: 'POST', body: inputs }),
};

export const reportsApi = {
  plots: () => request('/api/reports/plots'),
  generate: (plotId) => request(`/api/reports/${plotId}`),
};

export const notificationsApi = {
  list: () => request('/api/notifications'),
  markAllRead: () => request('/api/notifications/read-all', { method: 'PATCH' }),
  markRead: (id) => request(`/api/notifications/${id}/read`, { method: 'PATCH' }),
};

/** Read a local file (photo, PDF, recording) as a base64 string. */
export async function readFileBase64(fileUri) {
  let base64;
  try {
    // expo-file-system v57 — import from /legacy subpath to use readAsStringAsync
    const { readAsStringAsync, EncodingType } = await import('expo-file-system/legacy');
    base64 = await readAsStringAsync(fileUri, { encoding: EncodingType.Base64 });
  } catch (e) {
    // Fallback: try the new File class API
    try {
      const { File } = await import('expo-file-system');
      const file = new File(fileUri);
      const bytes = await file.bytes();
      // Convert Uint8Array to base64
      let binary = '';
      const chunk = 8192;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      base64 = btoa(binary);
    } catch (e2) {
      throw new Error('Could not read file: ' + (e2.message || e.message));
    }
  }
  return base64;
}

// Upload a document or photo via base64-encoded JSON.
// React Native's FormData/multipart has known issues with some multer versions.
// Base64 JSON is more reliable in Expo Go across all platforms.
export async function uploadDocument(fileUri, fileName, mimeType) {
  const base64 = await readFileBase64(fileUri);

  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    const res = await fetch(`${API_BASE_URL}/api/uploads`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ base64, fileName, mimeType }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
    return data; // { url }
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') throw new Error('Upload timed out. Check your connection.');
    throw error; // preserve original message — don't swallow it
  }
}