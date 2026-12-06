import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { DashboardMetrics, SessionUser } from '../../types/api';
import { playRealtimeSound } from './realtimeSound';

type RealtimeEvent = {
  event: string;
  version: number;
  data: unknown;
};

type RealtimeNotification = {
  id: string;
  title: string;
  message: string;
};

export type RealtimeSyncResult = {
  connectionState: ConnectionState;
  latestNotification: RealtimeNotification | null;
};

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

const websocketBaseUrl = import.meta.env.VITE_WS_URL || (
  import.meta.env.DEV
    ? 'ws://localhost:8000'
    : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`
);

function createSocketUrl(path: string) {
  const url = new URL(path, websocketBaseUrl);
  if (url.protocol === 'http:') url.protocol = 'ws:';
  if (url.protocol === 'https:') url.protocol = 'wss:';
  return url.toString();
}

function isRealtimeEvent(value: unknown): value is RealtimeEvent {
  if (typeof value !== 'object' || value === null) return false;
  const event = value as Partial<RealtimeEvent>;
  return typeof event.event === 'string' && event.version === 1 && 'data' in event;
}

function isDashboardMetrics(value: unknown): value is DashboardMetrics {
  if (typeof value !== 'object' || value === null) return false;
  const metrics = value as Partial<DashboardMetrics>;
  return typeof metrics.total_users === 'number' && typeof metrics.active_users === 'number';
}

export function useRealtimeSync(user: SessionUser): RealtimeSyncResult {
  const queryClient = useQueryClient();
  const [states, setStates] = useState<Record<string, ConnectionState>>({});
  const [latestNotification, setLatestNotification] = useState<RealtimeNotification | null>(null);

  useEffect(() => {
    let disposed = false;
    const sockets: WebSocket[] = [];
    const activeSockets = new Map<string, WebSocket>();
    const timers: number[] = [];
    const currentStates: Record<string, ConnectionState> = {};
    const channels = [
      ...(user.is_staff ? [{ key: 'dashboard', path: '/ws/dashboard/' }] : []),
      { key: 'activity', path: '/ws/activity/' },
      { key: 'notifications', path: '/ws/notifications/' },
    ];

    const updateState = (key: string, state: ConnectionState) => {
      currentStates[key] = state;
      if (!disposed) setStates({ ...currentStates });
    };

    const connect = (key: string, path: string, attempt = 0) => {
      if (disposed) return;
      const activeSocket = activeSockets.get(key);
      if (activeSocket && activeSocket.readyState < WebSocket.CLOSING) return;
      updateState(key, attempt === 0 ? 'connecting' : 'reconnecting');
      const socket = new WebSocket(createSocketUrl(path));
      activeSockets.set(key, socket);
      sockets.push(socket);

      socket.onopen = () => {
        if (disposed) return;
        updateState(key, 'connected');
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] }),
          queryClient.invalidateQueries({ queryKey: ['activity'] }),
          queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        ]);
      };

      socket.onmessage = (message) => {
        try {
          const event: unknown = JSON.parse(message.data);
          if (!isRealtimeEvent(event)) return;

          if (event.event === 'metrics.updated' && user.is_staff && isDashboardMetrics(event.data)) {
            queryClient.setQueryData<DashboardMetrics>(['dashboard-metrics'], event.data);
          }
          if (event.event === 'notification.created') {
            playRealtimeSound('notification');
            void queryClient.invalidateQueries({ queryKey: ['notifications'] });
            if (typeof event.data === 'object' && event.data !== null) {
              const notification = event.data as Partial<RealtimeNotification>;
              if (typeof notification.id === 'string'
                && typeof notification.title === 'string'
                && typeof notification.message === 'string') {
                setLatestNotification(notification as RealtimeNotification);
              }
            }
          }
          if (event.event === 'activity.created') {
            playRealtimeSound('activity');
            void queryClient.invalidateQueries({ queryKey: ['activity'] });
          }
        } catch {
          // Ignore malformed frames; the REST refresh on reconnect restores state.
        }
      };

      socket.onclose = (event) => {
        if (activeSockets.get(key) === socket) activeSockets.delete(key);
        if (disposed) return;
        updateState(key, 'offline');
        if (event.code === 4401) {
          void queryClient.invalidateQueries({ queryKey: ['session'] });
          return;
        }

        const backoff = Math.min(500 * 2 ** attempt, 30_000);
        const delay = backoff * (0.8 + Math.random() * 0.4);
        const timer = window.setTimeout(() => connect(key, path, attempt + 1), delay);
        timers.push(timer);
      };

      socket.onerror = () => socket.close();
    };

    channels.forEach(({ key, path }) => connect(key, path));
    const handleOnline = () => {
      channels.forEach(({ key, path }) => {
        connect(key, path);
      });
    };
    window.addEventListener('online', handleOnline);

    return () => {
      disposed = true;
      window.removeEventListener('online', handleOnline);
      timers.forEach(window.clearTimeout);
      sockets.forEach((socket) => socket.close(1000, 'Sessão encerrada'));
    };
  }, [queryClient, user.id, user.is_staff]);

  const expectedConnections = user.is_staff ? 3 : 2;
  let connectionState: ConnectionState;
  if (Object.keys(states).length >= expectedConnections
    && Object.values(states).every((state) => state === 'connected')) connectionState = 'connected';
  else if (Object.values(states).some((state) => state === 'reconnecting')) connectionState = 'reconnecting';
  else if (Object.values(states).some((state) => state === 'offline')) connectionState = 'offline';
  else connectionState = 'connecting';

  return { connectionState, latestNotification };
}

