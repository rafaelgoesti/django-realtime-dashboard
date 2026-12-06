import { api } from './client';
import type {
  ActivityLog,
  DashboardMetrics,
  Notification,
  PaginatedResponse,
} from '../../types/api';

export async function fetchDashboardMetrics(): Promise<DashboardMetrics> {
  const { data } = await api.get<DashboardMetrics>('/dashboard/metrics/');
  return data;
}

export async function fetchActivity(): Promise<PaginatedResponse<ActivityLog>> {
  const { data } = await api.get<PaginatedResponse<ActivityLog>>('/dashboard/activity/');
  return data;
}

export async function fetchNotifications(): Promise<PaginatedResponse<Notification>> {
  const { data } = await api.get<PaginatedResponse<Notification>>('/notifications/');
  return data;
}

export async function markNotificationAsRead(id: string): Promise<Notification> {
  const { data } = await api.post<Notification>(`/notifications/${id}/read/`);
  return data;
}
