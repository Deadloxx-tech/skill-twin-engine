import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAccessToken } from '../lib/api';

export interface UserProfile {
  fullName: string;
  headline: string;
  targetRole: string;
  weeklyHours: number;
  cgpa: number;
  githubUsername: string;
  linkedinUrl: string;
  manualSkills: string[];
  arenaPoints: number;
  arenaSolvedSlugs: string[];
}

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role: 'user' | 'mentor' | 'admin';
  plan?: 'free' | 'pro' | 'team';
  planStatus?: 'active' | 'past_due' | 'canceled';
  planExpiresAt?: string | null;
  agentRunsUsed?: number;
  emailVerified?: boolean;
  emailPreferences?: {
    jobAlerts: boolean;
    systemUpdates: boolean;
    digestFrequency: 'instant' | 'daily' | 'weekly';
  };
  profile: UserProfile;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  loginWithOtp: (email: string, code: string) => Promise<AuthUser>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    targetRole?: string;
    weeklyHours?: number;
    cgpa?: number;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ accessToken: string; user: AuthUser }>('/auth/refresh', {
        method: 'POST',
      });
      setAccessToken(res.accessToken);
      setUser(res.user);
    } catch {
      setAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await apiRequest<{ accessToken: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAccessToken(res.accessToken);
    setUser(res.user);
    return res.user;
  };

  const loginWithOtp = async (email: string, code: string): Promise<AuthUser> => {
    const res = await apiRequest<{ accessToken: string; user: AuthUser }>('/auth/login-otp', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
    setAccessToken(res.accessToken);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload: {
    fullName: string;
    email: string;
    password: string;
    targetRole?: string;
    weeklyHours?: number;
    cgpa?: number;
  }) => {
    const res = await apiRequest<{ accessToken: string; user: AuthUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAccessToken(res.accessToken);
    setUser(res.user);
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithOtp, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
