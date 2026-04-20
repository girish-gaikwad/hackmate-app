import { API_BASE_URL } from '../constants/api';
import { ApiResponse, AuthUser, LoginSuccess } from '../types/api';

const jsonHeaders = {
  'Content-Type': 'application/json',
};

async function post<T>(path: string, body: unknown, token?: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      ...jsonHeaders,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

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

async function get<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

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

export const authApi = {
  sendRegisterOtp: (email: string) =>
    post<{ message: string; email: string; waitSeconds: number }>(
      '/api/auth/register/send-otp',
      { email }
    ),

  verifyRegisterOtp: (input: {
    email: string;
    otp: string;
    password: string;
    confirmPassword: string;
  }) => post<LoginSuccess>('/api/auth/register/verify-otp', input),

  login: (email: string, password: string) =>
    post<LoginSuccess>('/api/auth/login', { email, password }),

  sendForgotOtp: (email: string) =>
    post<{ message: string; email: string; waitSeconds: number }>(
      '/api/auth/forgot-password/send-otp',
      { email }
    ),

  verifyForgotOtp: (input: {
    email: string;
    otp: string;
    newPassword: string;
    confirmPassword: string;
  }) => post<null>('/api/auth/forgot-password/verify-otp', input),

  refreshToken: (refreshToken: string) =>
    post<{ accessToken: string; refreshToken: string; expiresIn: string }>(
      '/api/auth/refresh-token',
      { refreshToken }
    ),

  me: (accessToken: string) => get<AuthUser>('/api/auth/me', accessToken),

  changePassword: (
    accessToken: string,
    input: {
      oldPassword: string;
      newPassword: string;
      confirmPassword: string;
    }
  ) => post<null>('/api/auth/change-password', input, accessToken),

  logout: (accessToken: string, refreshToken: string) =>
    post<null>('/api/auth/logout', { refreshToken }, accessToken),
};
