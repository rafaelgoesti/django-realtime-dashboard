import { Activity, ArrowUpRight } from 'lucide-react';
import type { ActivityLog } from '../types/api';

export function ActivityList({ activities }: { activities: ActivityLog[] }) {
  if (activities.length === 0) {
    return (
      <div className="flex min-h-40 flex-col items-center justify-center text-center">
        <div className="mb-3 grid size-11 place-items-center rounded-full bg-slate-100 text-slate-400">
          <Activity size={19} />
        </div>
        <p className="text-sm font-medium text-slate-700">Ainda sem atividades</p>
        <p className="mt-1 text-xs text-slate-400">As ações recentes aparecerão aqui.</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {activities.map((item) => (
        <article key={item.id} className="flex gap-3 py-4 first:pt-1 last:pb-1">
          <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
            <ArrowUpRight size={17} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-800">{item.description}</p>
            <p className="mt-1 text-xs text-slate-400">{item.action}</p>
          </div>
          <time className="whitespace-nowrap pt-0.5 text-xs text-slate-400">
            {new Date(item.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </time>
        </article>
      ))}
    </div>
  );
}
