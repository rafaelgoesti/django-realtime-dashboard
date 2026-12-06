import { useState, type FormEvent } from 'react';
import { Activity, ArrowRight, Eye, EyeOff, Radio } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '../../services/api/client';
import { signIn } from '../../services/api/auth';

export function LoginPage() {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const login = useMutation({
    mutationFn: () => signIn(username, password),
    onSuccess: (user) => queryClient.setQueryData(['session'], user),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    login.mutate();
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-40 -top-40 size-[520px] rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="absolute -bottom-48 -left-40 size-[520px] rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-indigo-500"><Radio size={21} /></div>
          <div>
            <p className="font-bold tracking-tight">Pulseboard</p>
            <p className="text-xs text-slate-400">Realtime Dashboard</p>
          </div>
        </div>
        <div className="relative max-w-lg pb-10">
          <div className="mb-7 flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-indigo-300">
            <Activity size={25} />
          </div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
            Acompanhe o que importa, em tempo real.
          </h1>
          <p className="mt-5 max-w-md leading-7 text-slate-400">
            Indicadores, atividade e notificações em um só lugar para ajudar sua equipe a agir com clareza.
          </p>
          <div className="mt-10 flex items-center gap-2 text-xs text-slate-500">
            <span className="size-2 rounded-full bg-emerald-400" />
            Plataforma protegida por autenticação Django
          </div>
        </div>
        <p className="relative text-xs text-slate-600">© 2026 Pulseboard</p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white"><Radio size={20} /></div>
            <div><p className="font-bold">Pulseboard</p><p className="text-xs text-slate-500">Realtime Dashboard</p></div>
          </div>
          <p className="text-sm font-semibold text-indigo-600">Bem-vindo de volta</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Entre na sua conta</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">Use suas credenciais para acessar o painel.</p>

          <form onSubmit={handleSubmit} className="mt-9 space-y-5">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700">Usuário</span>
              <input
                autoComplete="username"
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                placeholder="seu usuário"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700">Senha</span>
              <span className="relative block">
                <input
                  autoComplete="current-password"
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 pr-12 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                  placeholder="••••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            {login.isError && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {getErrorMessage(login.error)}
              </p>
            )}
            <button
              disabled={login.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-70"
            >
              {login.isPending ? 'Entrando…' : 'Entrar'}
              {!login.isPending && <ArrowRight size={17} />}
            </button>
          </form>
          <p className="mt-8 text-center text-xs leading-5 text-slate-400">
            Acesso gerenciado pela autenticação segura do projeto.
          </p>
        </div>
      </section>
    </main>
  );
}
