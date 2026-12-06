import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  Bell,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import type { SessionUser } from '../types/api';
import { signOut } from '../services/api/auth';
import { useRealtimeSync } from '../services/websocket/useRealtimeSync';
import { isRealtimeSoundEnabled, setRealtimeSoundEnabled } from '../services/websocket/realtimeSound';

const navigation = [
  { to: '/', label: 'Visão geral', icon: LayoutDashboard, end: true },
  { to: '/activity', label: 'Atividades', icon: Activity },
  { to: '/notifications', label: 'Notificações', icon: Bell },
];

const titles: Record<string, string> = {
  '/': 'Visão geral',
  '/activity': 'Atividades',
  '/notifications': 'Notificações',
};

export function AppShell({ user }: { user: SessionUser }) {
  const location = useLocation();
  const queryClient = useQueryClient();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(isRealtimeSoundEnabled);
  const { connectionState: realtimeState, latestNotification } = useRealtimeSync(user);
  const [dismissedNotificationId, setDismissedNotificationId] = useState<string | null>(null);

  useEffect(() => {
    if (!latestNotification) return;
    const timer = window.setTimeout(
      () => setDismissedNotificationId(latestNotification.id),
      7000,
    );
    return () => window.clearTimeout(timer);
  }, [latestNotification]);

  async function handleSignOut() {
    await signOut();
    queryClient.setQueryData(['session'], null);
    queryClient.clear();
  }

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-900 lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white px-5 py-7 lg:flex lg:flex-col">
        <div className="mb-12 flex items-center gap-3 px-2">
          <div className="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
            <Radio size={20} />
          </div>
          <div>
            <p className="font-bold tracking-tight">Pulseboard</p>
            <p className="text-xs text-slate-500">Real-time dashboard</p>
          </div>
        </div>

        <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
          Workspace
        </p>
        <nav className="space-y-1">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <Icon size={18} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto rounded-2xl bg-slate-950 p-4 text-white">
          <div className="mb-3 flex items-center gap-2 text-indigo-300">
            <Radio size={15} />
            <span className="text-xs font-semibold">Sistema ativo</span>
          </div>
          <p className="text-xs leading-5 text-slate-400">
            Indicadores e alertas conectados ao seu workspace.
          </p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur md:px-9">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileMenuOpen(true)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Abrir menu">
              <Menu size={20} />
            </button>
            <div>
              <p className="text-xs text-slate-400">Dashboard / {titles[location.pathname] ?? 'Painel'}</p>
              <h1 className="mt-0.5 text-lg font-semibold tracking-tight">{titles[location.pathname] ?? 'Painel'}</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 text-xs text-slate-500 md:flex" title="Estado da conexão em tempo real">
              <span className={`size-2 rounded-full ${realtimeState === 'connected' ? 'bg-emerald-500' : realtimeState === 'offline' ? 'bg-rose-500' : 'animate-pulse bg-amber-500'}`} />
              {realtimeState === 'connected' ? 'Ao vivo' : realtimeState === 'offline' ? 'Reconectando' : 'Conectando'}
            </div>
            <button
              type="button"
              onClick={() => {
                const nextValue = !soundEnabled;
                setRealtimeSoundEnabled(nextValue);
                setSoundEnabled(nextValue);
              }}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label={soundEnabled ? 'Silenciar avisos sonoros' : 'Ativar avisos sonoros'}
              aria-pressed={soundEnabled}
              title={soundEnabled ? 'Som ligado' : 'Som desligado'}
            >
              {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">{user?.username}</p>
              <p className="text-xs text-slate-500">{user?.is_staff ? 'Administrador' : 'Membro'}</p>
            </div>
            <div className="grid size-10 place-items-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
              {user?.username.slice(0, 1).toUpperCase()}
            </div>
            <button
              onClick={handleSignOut}
              className="ml-1 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Sair"
              title="Sair"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        {latestNotification && latestNotification.id !== dismissedNotificationId && (
          <div role="status" className="fixed right-5 top-20 z-40 w-[min(24rem,calc(100vw-2.5rem))] rounded-xl border border-indigo-100 bg-white p-4 shadow-xl shadow-slate-900/10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">{latestNotification.title}</p>
                <p className="mt-1 text-sm text-slate-600">{latestNotification.message}</p>
              </div>
              <button
                onClick={() => setDismissedNotificationId(latestNotification.id)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900"
                aria-label="Fechar notificação"
              >
                Fechar
              </button>
            </div>
          </div>
        )}

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" onClick={() => setMobileMenuOpen(false)}>
            <aside
              className="flex h-full w-[min(82vw,320px)] flex-col bg-white px-5 py-6 shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-9 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white"><Radio size={20} /></div>
                  <div><p className="font-bold">Pulseboard</p><p className="text-xs text-slate-500">Realtime Dashboard</p></div>
                </div>
                <button onClick={() => setMobileMenuOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Fechar menu">
                  <X size={18} />
                </button>
              </div>
              <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Workspace</p>
              <nav className="space-y-1">
                {navigation.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
                  >
                    <Icon size={18} strokeWidth={1.8} />{label}
                  </NavLink>
                ))}
              </nav>
            </aside>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] px-5 py-8 md:px-9 md:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
