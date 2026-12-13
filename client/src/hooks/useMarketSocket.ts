import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { apiRequest, getAccessToken } from '../lib/api';

export interface MarketJobItem {
  _id: string;
  title: string;
  roleSlug: string;
  company: string;
  location: string;
  remote: boolean;
  platform: string;
  url: string;
  salaryRange: string;
  descriptionSnippet: string;
  requiredSkills: string[];
  postedAt: string;
}

export interface TrendingSkillItem {
  skill: string;
  count: number;
}

export interface MarketPulsePayload {
  updatedAt: string;
  newJobsCount: number;
  trendingSkills: TrendingSkillItem[];
  latestJobs: MarketJobItem[];
}

export function useMarketSocket(roleSlug = 'all') {
  const [pulse, setPulse] = useState<MarketPulsePayload | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let active = true;

    // Initial REST snapshot so UI renders immediately
    apiRequest<{ updatedAt: string; trendingSkills: TrendingSkillItem[]; jobs: MarketJobItem[] }>(
      `/market/pulse?role=${encodeURIComponent(roleSlug)}`
    )
      .then((res) => {
        if (active) {
          setPulse({
            updatedAt: res.updatedAt,
            newJobsCount: 0,
            trendingSkills: res.trendingSkills,
            latestJobs: res.jobs,
          });
        }
      })
      .catch(() => undefined);

    const socketBase = (import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || '').replace(/\/$/, '') || '/';
    const socket: Socket = io(socketBase, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: true,
      auth: { token: getAccessToken() || undefined },
    });

    socket.on('connect', () => {
      if (active) setConnected(true);
      socket.emit('market:subscribe', roleSlug);
    });

    socket.on('disconnect', () => {
      if (active) setConnected(false);
    });

    socket.on('market:pulse', (payload: MarketPulsePayload) => {
      if (active) setPulse(payload);
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [roleSlug]);

  return { pulse, connected };
}
