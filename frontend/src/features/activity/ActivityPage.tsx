import { useQuery } from '@tanstack/react-query';
import { ActivityList } from '../../components/ActivityList';
import { fetchActivity } from '../../services/api/dashboard';

export function ActivityPage() {
  const activity = useQuery({ queryKey: ['activity'], queryFn: fetchActivity });

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-100/70 md:p-7">
      <div className="mb-6">
        <p className="text-sm font-medium text-indigo-600">Seu histórico</p>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950">Atividades recentes</h2>
        <p className="mt-1 text-sm text-slate-500">Ações registradas para sua conta.</p>
      </div>
      {activity.isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-50" />
      ) : activity.isError ? (
        <p role="alert" className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700">Não foi possível carregar o histórico.</p>
      ) : (
        <ActivityList activities={activity.data?.results ?? []} />
      )}
    </section>
  );
}
