import { API_BASE_URL } from '../constants/api';
import { ApiResponse } from '../types/api';
import { authApi } from './authApi';
import { tokenStorage } from './tokenStorage';

const jsonHeaders = {
  'Content-Type': 'application/json',
};

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type RequestOptions = {
  method?: Method;
  body?: unknown;
  auth?: boolean;
};

let refreshingPromise: Promise<string> | null = null;

async function tryRefreshAccessToken(): Promise<string> {
  if (!refreshingPromise) {
    refreshingPromise = (async () => {
      const refreshToken = await tokenStorage.getRefreshToken();
      if (!refreshToken) {
        throw new Error('Missing refresh token');
      }

      const tokens = await authApi.refreshToken(refreshToken);
      await tokenStorage.setTokens(tokens.accessToken, tokens.refreshToken);
      return tokens.accessToken;
    })().finally(() => {
      refreshingPromise = null;
    });
  }

  return refreshingPromise;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = false } = options;

  let accessToken = auth ? await tokenStorage.getAccessToken() : null;
  const makeRequest = async (token: string | null) => {
    return fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...jsonHeaders,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  };

  let res = await makeRequest(accessToken);

  if (res.status === 401 && auth) {
    try {
      accessToken = await tryRefreshAccessToken();
      res = await makeRequest(accessToken);
    } catch {
      await tokenStorage.clearTokens();
      throw new Error('Session expired. Please login again.');
    }
  }

  const text = await res.text();
  let payload: ApiResponse<T>;
  try {
    payload = JSON.parse(text);
  } catch (e) {
    throw new Error(res.ok ? 'Invalid JSON response from server' : text);
  }

  if (!res.ok || !payload.success) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data;
}
