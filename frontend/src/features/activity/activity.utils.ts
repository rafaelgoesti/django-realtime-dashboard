import type { ActivityLog } from '../../types/api';

type ActivityPoint = { day: string; count: number };

export function buildActivitySeries(activities: ActivityLog[]): ActivityPoint[] {
  const days = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - offset));
    return date;
  });

  return days.map((date) => {
    const dayKey = date.toLocaleDateString('pt-BR');
    const count = activities.filter(
      (activity) => new Date(activity.created_at).toLocaleDateString('pt-BR') === dayKey,
    ).length;
    return {
      day: date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
      count,
    };
  });
}
