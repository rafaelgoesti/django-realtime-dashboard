import { Bell, Check } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Notification } from '../types/api';
import { markNotificationAsRead } from '../services/api/dashboard';

export function NotificationList({ notifications }: { notifications: Notification[] }) {
  const queryClient = useQueryClient();
  const markRead = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (notifications.length === 0) {
    return (
      <div className="flex min-h-40 flex-col items-center justify-center text-center">
        <div className="mb-3 grid size-11 place-items-center rounded-full bg-amber-50 text-amber-500">
          <Bell size={18} />
        </div>
        <p className="text-sm font-medium text-slate-700">Tudo em dia</p>
        <p className="mt-1 text-xs text-slate-400">Suas notificações aparecerão aqui.</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {notifications.map((notification) => (
        <article key={notification.id} className="flex gap-3 py-4 first:pt-1 last:pb-1">
          <span className={`mt-2 size-2 shrink-0 rounded-full ${notification.read ? 'bg-slate-200' : 'bg-indigo-500'}`} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800">{notification.title}</p>
            <p className="mt-1 line-clamp-2 text-sm leading-5 text-slate-500">{notification.message}</p>
            <time className="mt-2 block text-xs text-slate-400">
              {new Date(notification.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
            </time>
          </div>
          {!notification.read && (
            <button
              onClick={() => markRead.mutate(notification.id)}
              className="self-start rounded-lg p-2 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600"
              aria-label="Marcar como lida"
              title="Marcar como lida"
            >
              <Check size={16} />
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
