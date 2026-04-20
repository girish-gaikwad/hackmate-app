import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi } from '../services/authApi';
import { profileApi } from '../services/profileApi';
import { tokenStorage } from '../services/tokenStorage';
import { AuthUser } from '../types/api';

interface AuthStore {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authEmail: string | null;
  login: (email: string, password: string) => Promise<void>;
  sendRegisterOtp: (email: string) => Promise<{ waitSeconds: number }>;
  verifyRegisterOtp: (payload: {
    email: string;
    otp: string;
    password: string;
    confirmPassword: string;
  }) => Promise<void>;
  sendForgotPasswordOtp: (email: string) => Promise<{ waitSeconds: number }>;
  verifyForgotPasswordOtp: (payload: {
    email: string;
    otp: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<void>;
  changePassword: (payload: {
    oldPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (updates: Parameters<typeof profileApi.update>[0]) => Promise<void>;
  setLoading: (loading: boolean) => void;
  loadUser: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: true,
      authEmail: null,

      setLoading: (loading) => set({ isLoading: loading }),

      loadUser: async () => {
        try {
          const accessToken = await tokenStorage.getAccessToken();
          if (!accessToken) {
            set({ user: null, isAuthenticated: false });
            return;
          }

          const user = await authApi.me(accessToken);
          set({ user, isAuthenticated: true });
        } catch (error) {
          console.log('Error loading user:', error);
          await tokenStorage.clearTokens();
          set({ user: null, isAuthenticated: false });
        } finally {
          set({ isLoading: false });
        }
      },

      login: async (email: string, password: string) => {
        if (get().isLoading) return;
        set({ isLoading: true });
        try {
          const session = await authApi.login(email, password);
          await tokenStorage.setTokens(session.accessToken, session.refreshToken);
          set({ user: session.user, isAuthenticated: true, authEmail: session.user.email });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Login failed';
          throw new Error(message);
        } finally {
          set({ isLoading: false });
        }
      },

      sendRegisterOtp: async (email: string) => {
        if (get().isLoading) return;
        set({ isLoading: true });
        try {
          const data = await authApi.sendRegisterOtp(email);
          set({ authEmail: email });
          return { waitSeconds: data.waitSeconds };
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Could not send OTP';
          throw new Error(message);
        } finally {
          set({ isLoading: false });
        }
      },

      verifyRegisterOtp: async (payload) => {
        if (get().isLoading) return;
        set({ isLoading: true });
        try {
          const session = await authApi.verifyRegisterOtp(payload);
          await tokenStorage.setTokens(session.accessToken, session.refreshToken);
          set({
            user: session.user,
            isAuthenticated: true,
            authEmail: session.user.email,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'OTP verification failed';
          throw new Error(message);
        } finally {
          set({ isLoading: false });
        }
      },

      sendForgotPasswordOtp: async (email: string) => {
        if (get().isLoading) return;
        set({ isLoading: true });
        try {
          const data = await authApi.sendForgotOtp(email);
          set({ authEmail: email });
          return { waitSeconds: data.waitSeconds };
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Could not send OTP';
          throw new Error(message);
        } finally {
          set({ isLoading: false });
        }
      },

      verifyForgotPasswordOtp: async (payload) => {
        if (get().isLoading) return;
        set({ isLoading: true });
        try {
          await authApi.verifyForgotOtp(payload);
        } catch (error) {
          const message = error instanceof Error ? error.message : 'OTP verification failed';
          throw new Error(message);
        } finally {
          set({ isLoading: false });
        }
      },

      changePassword: async (payload) => {
        if (get().isLoading) return;
        set({ isLoading: true });
        try {
          const token = await tokenStorage.getAccessToken();
          if (!token) {
            throw new Error('Session expired. Please login again.');
          }

          await authApi.changePassword(token, payload);
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Could not change password';
          throw new Error(message);
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        try {
          const accessToken = await tokenStorage.getAccessToken();
          const refreshToken = await tokenStorage.getRefreshToken();
          if (accessToken && refreshToken) {
            await authApi.logout(accessToken, refreshToken);
          }
        } catch (error) {
          console.log('Error during logout:', error);
        } finally {
          await tokenStorage.clearTokens();
          set({ user: null, isAuthenticated: false });
        }
      },

      updateProfile: async (updates) => {
        const { user } = get();
        if (!user) return;

        set({ isLoading: true });
        try {
          const updatedUser = await profileApi.update(updates);
          set({ user: updatedUser });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Could not update profile';
          throw new Error(message);
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        authEmail: state.authEmail,
      }),
    }
  )
);