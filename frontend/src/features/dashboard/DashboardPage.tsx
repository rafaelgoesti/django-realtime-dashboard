import { Activity, Bell, CheckCircle2, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ActivityChart } from '../../components/ActivityChart';
import { ActivityList } from '../../components/ActivityList';
import { MetricCard } from '../../components/MetricCard';
import { NotificationList } from '../../components/NotificationList';
import { fetchActivity, fetchDashboardMetrics, fetchNotifications } from '../../services/api/dashboard';
import type { SessionUser } from '../../types/api';

function PanelTitle({ title, to, linkLabel }: { title: string; to: string; linkLabel: string }) {
  return (
    <div className="mb-5 flex items-center justify-between">
      <h2 className="font-semibold tracking-tight text-slate-900">{title}</h2>
      <Link to={to} className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">{linkLabel}</Link>
    </div>
  );
}

export function DashboardPage({ user }: { user: SessionUser }) {
  const activityQuery = useQuery({ queryKey: ['activity'], queryFn: fetchActivity });
  const notificationQuery = useQuery({ queryKey: ['notifications'], queryFn: fetchNotifications });
  const metricsQuery = useQuery({
    queryKey: ['dashboard-metrics'],
    queryFn: fetchDashboardMetrics,
    enabled: user.is_staff,
  });
  const activities = activityQuery.data?.results ?? [];
  const notifications = notificationQuery.data?.results ?? [];
  const unreadCount = notifications.filter((notification) => !notification.read).length;

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-600">Seu workspace</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 md:text-3xl">
            Olá, {user.username} <span aria-hidden="true">👋</span>
          </h2>
          <p className="mt-2 text-sm text-slate-500">Aqui está o resumo da sua atividade recente.</p>
        </div>
        <div className="flex items-center gap-2 self-start rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:self-auto">
          <span className="size-1.5 rounded-full bg-emerald-500" /> Atualizado agora
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {user.is_staff && (
          <>
            <MetricCard
              label="Usuários totais"
              value={metricsQuery.data?.total_users ?? '—'}
              detail="Contas cadastradas na plataforma"
              icon={Users}
              accent="bg-indigo-50 text-indigo-600"
            />
            <MetricCard
              label="Usuários ativos"
              value={metricsQuery.data?.active_users ?? '—'}
              detail="Contas habilitadas para acesso"
              icon={CheckCircle2}
              accent="bg-emerald-50 text-emerald-600"
            />
          </>
        )}
        <MetricCard
          label="Atividades recentes"
          value={activityQuery.data?.count ?? '—'}
          detail="Registros no seu histórico"
          icon={Activity}
          accent="bg-sky-50 text-sky-600"
        />
        <MetricCard
          label="Não lidas"
          value={unreadCount}
          detail="Notificações aguardando sua atenção"
          icon={Bell}
          accent="bg-amber-50 text-amber-600"
        />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-100/70 md:p-6">
          <PanelTitle title="Atividade nos últimos 7 dias" to="/activity" linkLabel="Ver histórico" />
          {activityQuery.isLoading ? (
            <div className="h-[250px] animate-pulse rounded-xl bg-slate-50" />
          ) : (
            <ActivityChart activities={activities} />
          )}
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-100/70 md:p-6">
          <PanelTitle title="Notificações recentes" to="/notifications" linkLabel="Ver todas" />
          {notificationQuery.isLoading ? (
            <div className="h-40 animate-pulse rounded-xl bg-slate-50" />
          ) : (
            <NotificationList notifications={notifications.slice(0, 4)} />
          )}
        </article>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-100/70 md:p-6">
        <PanelTitle title="Atividade recente" to="/activity" linkLabel="Abrir histórico" />
        {activityQuery.isLoading ? (
          <div className="h-36 animate-pulse rounded-xl bg-slate-50" />
        ) : (
          <ActivityList activities={activities.slice(0, 5)} />
        )}
      </section>
    </div>
  );
}
