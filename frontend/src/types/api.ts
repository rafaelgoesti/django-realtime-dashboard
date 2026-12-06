export type SessionUser = {
  id: number | string;
  username: string;
  is_staff: boolean;
};

export type DashboardMetrics = {
  total_users: number;
  active_users: number;
};

export type ActivityLog = {
  id: number;
  action: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type Notification = {
  id: string;
  title: string;
  message: string;
  read: boolean;
  created_at: string;
};

export type PaginatedResponse<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};
