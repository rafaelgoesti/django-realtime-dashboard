import type { LucideIcon } from 'lucide-react';

type MetricCardProps = {
  label: string;
  value: number | string;
  detail: string;
  icon: LucideIcon;
  accent: string;
};

export function MetricCard({ label, value, detail, icon: Icon, accent }: MetricCardProps) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-100/70">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
        </div>
        <div className={`grid size-11 place-items-center rounded-xl ${accent}`}>
          <Icon size={20} />
        </div>
      </div>
      <p className="mt-4 text-xs text-slate-400">{detail}</p>
    </article>
  );
}
