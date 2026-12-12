import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api/v1';

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

/**
 * Attach the access token to every outgoing request.
 * Tokens are stored in memory (not localStorage) by the auth store.
 */
export const setAccessToken = (token) => {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      // Only attempt a token refresh when the original request carried an
      // access token (Authorization header). Login/register requests have no
      // bearer token, so a 401 there means invalid credentials — not an expired
      // access token. Retrying refresh on them masks the real error with
      // "Refresh token required", which is misleading on the login page.
      if (!original.headers?.Authorization) {
        return Promise.reject(error);
      }
      original._retry = true;
      try {
        const { data } = await axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true });
        setAccessToken(data.accessToken);
        return api(original);
      } catch (refreshErr) {
        // Refresh failed: user must log in again
        return Promise.reject(refreshErr);
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Invitation API helpers
 */
export const inviteMember = async (tripId, email) => {
  const { data } = await api.post(`/trips/${tripId}/invite`, { email });
  return data;
};

export const listTripInvitations = async (tripId) => {
  const { data } = await api.get(`/trips/${tripId}/invitations`);
  return data;
};

export const revokeInvitation = async (tripId, invitationId) => {
  const { data } = await api.delete(`/trips/${tripId}/invitations/${invitationId}`);
  return data;
};

export const acceptInvitation = async (token) => {
  const { data } = await api.post(`/trips/invitations/${token}/accept`);
  return data;
};

export const getPublicInvitation = async (token) => {
  const { data } = await api.get(`/trips/invitations/${token}`);
  return data;
};

/**
 * Analytics API helpers
 */
export const getTripAnalytics = async (tripId) => {
  const { data } = await api.get(`/trips/${tripId}/analytics`);
  return data;
};

/**
 * Route (driving path) API helpers
 */
export const getTripRoute = async (tripId) => {
  const { data } = await api.get(`/trips/${tripId}/route`);
  return data;
};

export const computeTripRoute = async (tripId) => {
  const { data } = await api.post(`/trips/${tripId}/route`);
  return data;
};

/**
 * Same-destination riders API helper
 */
export const getSameDestinationRiders = async (limit = 20) => {
  const { data } = await api.get(`/users/same-destination-riders`, { params: { limit } });
  return data;
};

/**
 * Place search API helper (OpenStreetMap Nominatim)
 */
export const searchPlaces = async (query, limit = 10) => {
  const { data } = await api.get('/places/search', { params: { q: query, limit } });
  return data;
};
