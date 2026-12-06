import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { NotificationList } from '../../components/NotificationList';
import { fetchNotifications } from '../../services/api/dashboard';

export function NotificationsPage() {
  const notifications = useQuery({ queryKey: ['notifications'], queryFn: fetchNotifications });
  const unreadCount = notifications.data?.results.filter((notification) => !notification.read).length ?? 0;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-100/70 md:p-7">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-600">Caixa de entrada</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950">Notificações</h2>
          <p className="mt-1 text-sm text-slate-500">Mensagens e atualizações da sua conta.</p>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
          <Bell size={14} /> {unreadCount} não lidas
        </div>
      </div>
      {notifications.isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-50" />
      ) : notifications.isError ? (
        <p role="alert" className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700">Não foi possível carregar as notificações.</p>
      ) : (
        <NotificationList notifications={notifications.data?.results ?? []} />
      )}
    </section>
  );
}
